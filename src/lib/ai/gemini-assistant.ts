/**
 * Grounded Gemini AI Engine for VayuPlan.
 *
 * Orchestrates Google Gemini using `@google/genai` with a 5-model cascade
 * (`primary -> fallback models`), strict factual grounding against Stage 2 physics,
 * and instant deterministic fallback with redacted server diagnostics.
 */

import { GoogleGenAI } from "@google/genai";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  AssistantPlanResponseSchema,
  FallbackReason,
  HouseholdProfile,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { buildDeterministicPlan } from "@/lib/ai/fallback-plan";
import {
  CHAT_RESPONSE_SCHEMA,
  CHAT_SYSTEM_PROMPT,
  ENUM_HUMAN_LABELS,
  PLAN_RESPONSE_SCHEMA,
  PLAN_SYSTEM_PROMPT,
  buildChatPrompt,
  buildPlanUserPrompt,
  collectCitedMetrics,
  sanitizeEnumLeaks,
} from "@/lib/ai/gemini-prompts";
import { buildDeterministicChatFallback } from "@/lib/ai/gemini-chat-prompts";
import {
  ChatJsonSchema,
  InvalidJsonError,
  normalizeChatPayload,
  normalizePlanPayload,
  parseJsonPayload,
  stripCodeFences,
} from "@/lib/ai/gemini-parsers";
import {
  classifyGeminiError,
  generateWithModelCascade,
  sanitizeErrorMessage,
} from "@/lib/ai/gemini-cascade";
import { getGeminiApiKey, getGeminiCandidateModels, getGeminiModel } from "@/lib/security/env";
import { MemoryCache } from "@/lib/security/cache";
import { logger } from "@/lib/security/logger";
import { sanitizeString } from "@/lib/security/sanitize";

export { ENUM_HUMAN_LABELS, sanitizeEnumLeaks, stripCodeFences };

const PLAN_CACHE_TTL_MS = 1200000;
const PLAN_CACHE_MAX_ENTRIES = 100;
const NAQI_CACHE_BUCKET_SIZE = 5;
const planCache = new MemoryCache<AssistantPlanResponse>(PLAN_CACHE_TTL_MS, PLAN_CACHE_MAX_ENTRIES);

/** Clears the cached AI plans (used in tests and cache resets). */
export function clearPlanCache(): void {
  planCache.clear();
}

function getPlanCacheKey(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  modelsKey: string
): string {
  const loc = snapshot.location.name.toLowerCase();
  const naqi = Math.round(snapshot.naqi / NAQI_CACHE_BUCKET_SIZE) * NAQI_CACHE_BUCKET_SIZE;
  const profKey = `${profile.persona}_${profile.hasRespiratorySensitivity}_${profile.commuteDistanceKm}_${profile.currentCommuteMode}_${profile.maskType}_${profile.windowsState}_${profile.hasAirPurifier}_${profile.usesIncenseOrSolidFuel}`;
  return `plan_${modelsKey}_${loc}_${naqi}_${profKey}`;
}

/**
 * Generates an AI-synthesized, grounded daily air quality action plan.
 * Cascades across candidate models on 503/429/404/timeout before falling back cleanly.
 */
export async function generatePersonalizedPlan(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  analytics: ComputedAnalytics
): Promise<AssistantPlanResponse> {
  const candidates = getGeminiCandidateModels();
  const primaryModel = getGeminiModel();
  const cacheKey = getPlanCacheKey(snapshot, profile, candidates.join(","));
  const cached = planCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    logger.error("[VayuPlan Gemini]", {
      context: "plan",
      model: primaryModel,
      fallbackReason: "missing_api_key",
      error: "GEMINI_API_KEY is unset or empty.",
    });
    return buildDeterministicPlan(snapshot, profile, analytics, "missing_api_key");
  }

  const userPrompt = buildPlanUserPrompt(snapshot, profile, analytics);
  let attemptedModel = primaryModel;

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
    const { rawText, modelUsed } = await generateWithModelCascade({
      ai,
      contents: userPrompt,
      systemInstruction: PLAN_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: PLAN_RESPONSE_SCHEMA,
      contextLabel: "plan",
      apiKey,
    });
    attemptedModel = modelUsed;

    const parsedJson = parseJsonPayload(rawText);
    const normalized = normalizePlanPayload(parsedJson, modelUsed);
    const validation = AssistantPlanResponseSchema.safeParse(normalized);

    if (validation.success) {
      planCache.set(cacheKey, validation.data);
      return validation.data;
    }

    const schemaErrMsg = sanitizeErrorMessage(validation.error.message, apiKey);
    logger.error("[VayuPlan Gemini]", {
      context: "plan",
      model: modelUsed,
      fallbackReason: "invalid_json",
      error: `Schema validation failed: ${schemaErrMsg}`,
    });
    return buildDeterministicPlan(snapshot, profile, analytics, "invalid_json");
  } catch (err) {
    const sanitizedMsg = sanitizeErrorMessage(err, apiKey);
    const fallbackReason = classifyGeminiError(err, sanitizedMsg);
    logger.error("[VayuPlan Gemini]", {
      context: "plan",
      model: attemptedModel,
      candidatesTried: candidates,
      fallbackReason,
      error: sanitizedMsg,
    });
    return buildDeterministicPlan(snapshot, profile, analytics, fallbackReason);
  }
}

/** Response structure returned by grounded Gemini or deterministic copilot queries. */
export interface GroundedQuestionResult {
  answer: string;
  mode: "ai" | "deterministic_fallback";
  fallbackReason?: FallbackReason;
  modelUsed?: string;
  citedMetrics: string[];
}

/**
 * Answers a user query grounded strictly in live telemetry and computed physics.
 * Cascades across candidate models on 503/429/404/timeout before falling back cleanly.
 */
export async function answerGroundedQuestion(
  question: string,
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  analytics: ComputedAnalytics
): Promise<GroundedQuestionResult> {
  const sanitizedQuestion = sanitizeString(question, 400);
  if (!sanitizedQuestion) {
    return {
      answer: "Please ask a question regarding your air quality plan or environment.",
      mode: "deterministic_fallback",
      citedMetrics: [],
    };
  }

  const apiKey = getGeminiApiKey();
  const candidates = getGeminiCandidateModels();
  const primaryModel = getGeminiModel();
  const citedMetrics = collectCitedMetrics(snapshot, analytics);

  if (!apiKey) {
    logger.error("[VayuPlan Gemini]", {
      context: "chat",
      model: primaryModel,
      fallbackReason: "missing_api_key",
      error: "GEMINI_API_KEY is unset or empty.",
    });
    return buildDeterministicChatFallback(snapshot, analytics, "missing_api_key", citedMetrics);
  }

  const prompt = buildChatPrompt(sanitizedQuestion, snapshot, profile, analytics);
  let attemptedModel = primaryModel;

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
    const { rawText, modelUsed } = await generateWithModelCascade({
      ai,
      contents: prompt,
      systemInstruction: CHAT_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: CHAT_RESPONSE_SCHEMA,
      contextLabel: "chat",
      apiKey,
    });
    attemptedModel = modelUsed;

    const cleaned = stripCodeFences(rawText);

    if (cleaned.startsWith("{") || cleaned.startsWith("[")) {
      const parsedJson = parseJsonPayload(rawText);
      const normalized = normalizeChatPayload(parsedJson);
      const validation = ChatJsonSchema.safeParse(normalized);
      if (!validation.success) {
        throw new InvalidJsonError(`Chat JSON validation failed: ${validation.error.message}`);
      }
      return { answer: validation.data.answer, mode: "ai", modelUsed, citedMetrics };
    }

    if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
      try {
        const unwrapped: unknown = JSON.parse(cleaned);
        if (typeof unwrapped === "string" && unwrapped.trim().length > 0) {
          return { answer: unwrapped.trim(), mode: "ai", modelUsed, citedMetrics };
        }
      } catch {
        // Fall through to plain text check
      }
    }

    if (cleaned.length > 0) {
      return { answer: cleaned, mode: "ai", modelUsed, citedMetrics };
    }

    throw new Error("Empty answer text after normalization.");
  } catch (err) {
    const sanitizedMsg = sanitizeErrorMessage(err, apiKey);
    const fallbackReason = classifyGeminiError(err, sanitizedMsg);
    logger.error("[VayuPlan Gemini]", {
      context: "chat",
      model: attemptedModel,
      candidatesTried: candidates,
      fallbackReason,
      error: sanitizedMsg,
    });
    return buildDeterministicChatFallback(snapshot, analytics, fallbackReason, citedMetrics);
  }
}
