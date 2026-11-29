/**
 * Multi-model Gemini resilience cascade, error classifier, response extractor,
 * and key-redacting error sanitizer.
 */

import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import { FallbackReason } from "@/types/air-quality";
import { InvalidJsonError } from "@/lib/ai/gemini-parsers";
import { getGeminiCandidateModels } from "@/lib/security/env";
import { logger } from "@/lib/security/logger";
import { sanitizeString } from "@/lib/security/sanitize";

const PER_ATTEMPT_TIMEOUT_MS = 15000;

/** Input options for executing a request across the candidate Gemini model chain. */
export interface ModelCascadeParams {
  ai: GoogleGenAI;
  contents: string;
  systemInstruction: string;
  responseMimeType: string;
  responseSchema: Schema;
  contextLabel: "plan" | "chat";
  apiKey: string;
}

/** Result returned when a model in the cascade produces non-empty output. */
export interface ModelCascadeResult {
  rawText: string;
  modelUsed: string;
}

/** Redacts API keys and URL query credentials from arbitrary error inputs. */
export function sanitizeErrorMessage(err: unknown, apiKey?: string | null): string {
  let rawMessage = "Unknown error";

  if (err instanceof Error) {
    rawMessage = err.message || err.name || "Unknown error";
  } else if (typeof err === "string") {
    rawMessage = err;
  } else if (err !== null && err !== undefined) {
    try {
      rawMessage = JSON.stringify(err);
    } catch {
      rawMessage = String(err);
    }
  }

  let safe = rawMessage;
  if (apiKey && apiKey.trim().length > 0) {
    safe = safe.split(apiKey.trim()).join("[REDACTED]");
  }
  safe = safe
    .replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, "[REDACTED_API_KEY]");

  return sanitizeString(safe, 500) || "Unknown error";
}

/** Maps a sanitized Gemini failure into a typed user/telemetry `FallbackReason`. */
export function classifyGeminiError(err: unknown, sanitizedMessage: string): FallbackReason {
  if (err instanceof InvalidJsonError || err instanceof SyntaxError) {
    return "invalid_json";
  }

  const errObj =
    err && typeof err === "object"
      ? (err as { name?: unknown; status?: unknown; code?: unknown })
      : null;

  if (
    errObj?.name === "AbortError" ||
    /\b(abort(?:ed)?|timed?\s*out|timeout|ETIMEDOUT)\b/i.test(sanitizedMessage)
  ) {
    return "timeout";
  }

  if (
    errObj?.status === 429 ||
    errObj?.code === 429 ||
    /\b429\b|quota|rate[-_\s]?limit|resource[_\s]+(?:has[_\s]+been[_\s]+)?exhausted|too many requests/i.test(
      sanitizedMessage
    )
  ) {
    return "quota_exceeded";
  }

  if (
    errObj?.status === 404 ||
    errObj?.code === 404 ||
    /\b404\b|model[_\s]+not[_\s]+found|model.*not found|not found for api version|models\/.+ is not found|unsupported model/i.test(
      sanitizedMessage
    )
  ) {
    return "model_not_found";
  }

  return "upstream_error";
}

function isRetryableCascadeError(err: unknown, sanitizedMessage: string): boolean {
  const errObj =
    err && typeof err === "object"
      ? (err as { name?: unknown; status?: unknown; code?: unknown })
      : null;

  if (errObj?.name === "AbortError") {
    return true;
  }

  const numericStatus =
    typeof errObj?.status === "number"
      ? errObj.status
      : typeof errObj?.code === "number"
        ? errObj.code
        : null;

  if (
    numericStatus === 503 ||
    numericStatus === 429 ||
    numericStatus === 404 ||
    numericStatus === 400
  ) {
    return true;
  }

  return /\b(503|429|404|400)\b|UNAVAILABLE|high\s+demand|RESOURCE[_\s]+EXHAUSTED|INVALID[_\s]+ARGUMENT|quota|rate[-_\s]?limit|too\s+many\s+requests|model[_\s]+not[_\s]+found|not\s+found|unsupported\s+model|abort(?:ed)?|timed?\s*out|timeout|ETIMEDOUT/i.test(
    sanitizedMessage
  );
}

/**
 * Extracts text safely from a `@google/genai` response without throwing on
 * missing getters or thought parts.
 */
function extractResponseText(response: unknown): string {
  if (!response || typeof response !== "object") {
    return "";
  }

  const resObj = response as {
    text?: unknown;
    output_text?: unknown;
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: unknown; thought?: unknown }>;
      };
    }>;
  };

  try {
    if (typeof resObj.text === "string" && resObj.text.trim().length > 0) {
      return resObj.text.trim();
    }
  } catch {
    // Fall through to candidate parts
  }

  if (Array.isArray(resObj.candidates)) {
    for (const candidate of resObj.candidates) {
      const parts = candidate?.content?.parts;
      if (!Array.isArray(parts)) continue;
      const joined = parts
        .filter((part) => part && typeof part.text === "string" && part.thought !== true)
        .map((part) => part.text as string)
        .join("")
        .trim();
      if (joined.length > 0) {
        return joined;
      }
    }
  }

  if (typeof resObj.output_text === "string" && resObj.output_text.trim().length > 0) {
    return resObj.output_text.trim();
  }

  return "";
}

/**
 * Iterates through ordered Gemini candidate models with a 15s per-attempt timeout
 * and `ThinkingLevel.LOW` for predictable latency.
 */
export async function generateWithModelCascade(
  params: ModelCascadeParams
): Promise<ModelCascadeResult> {
  const candidates = getGeminiCandidateModels();
  let lastError: unknown = null;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PER_ATTEMPT_TIMEOUT_MS);

    try {
      const response = await params.ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: params.responseMimeType,
          responseSchema: params.responseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: controller.signal,
        },
      });

      const rawText = extractResponseText(response);
      if (!rawText) {
        throw new Error("Empty response text received from Gemini model.");
      }

      return { rawText, modelUsed: model };
    } catch (err) {
      lastError = err;
      const sanitizedMsg = sanitizeErrorMessage(err, params.apiKey);
      const hasMoreCandidates = i < candidates.length - 1;

      if (hasMoreCandidates && isRetryableCascadeError(err, sanitizedMsg)) {
        logger.warn("[VayuPlan Gemini]", {
          context: params.contextLabel,
          model,
          status: "cascading_to_next_model",
          nextModel: candidates[i + 1],
          error: sanitizedMsg,
        });
        continue;
      }

      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError ?? new Error("All candidate Gemini models failed.");
}
