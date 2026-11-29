/**
 * Grounded Gemini prompt templates, response schemas, and human-friendly
 * enum sanitization for VayuPlan.
 */

import { Type, type Schema } from "@google/genai";
import { AirQualitySnapshot, HouseholdProfile } from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";

/** Standard advisory disclaimer appended when missing from model JSON. */
export const DEFAULT_DISCLAIMER =
  "Disclaimer: VayuPlan provides AI-synthesized environmental risk-mitigation insights grounded in CPCB NAQI telemetry and exposure physics. It is not personal medical advice.";

/** Human-readable phrases mapped from internal domain enums before AI synthesis. */
export const ENUM_HUMAN_LABELS: Record<string, string> = {
  SEAL_WINDOWS: "Keep windows tightly sealed",
  BRIEF_VENTILATION: "Brief controlled ventilation (15–20 mins)",
  OPEN_WINDOWS: "Open windows for natural airflow",
  petrol_car: "Petrol car (closed cabin)",
  two_wheeler: "Two-wheeler (motorbike/scooter)",
  metro_transit: "Metro transit rail",
  carpool: "Carpool / Shared cab",
  bicycle_walk: "Bicycle or walking",
  work_from_home: "Work from home / Remote",
  commuter: "Daily urban commuter",
  family_with_kids: "Family with young children",
  senior_citizen: "Senior citizen",
  student_athlete: "Student athlete",
  none: "No mask",
  cloth: "Cloth mask",
  surgical: "Surgical mask",
  n95: "N95 / FFP2 respirator",
  open: "Open windows",
  cracked: "Partially open windows",
  sealed: "Tightly sealed windows",
};

const BASE_GROUNDING_RULES = `You are VayuPlan's Expert Urban Air Quality Advisor for India (Google Prompt Wars Challenge 6).

CRITICAL INSTRUCTIONS & GROUNDING RULES:
1. NEVER INVENT OR ALTER ANY METRICS. Use and cite ONLY the verified telemetry, exposure window hours, inhaled PM2.5 doses, and emissions numbers supplied in the user context.
2. Tailor every recommendation specifically to the user's Indian urban environment, their persona, respiratory health status, commute mode, and home setup.
3. For every recommendation, detail the concrete physical mechanism ("whyMechanism") and the exact quantified impact ("directImpact").
4. CRITICAL SAFETY GUARD: When ambient NAQI > 200 (Poor, Very Poor, or Severe), you MUST NEVER advise or encourage outdoor jogging, cycling, or active commuting. Emphasize indoor alternatives and N95 protection.
5. STRICT NEGATIVE CONSTRAINT: NEVER use raw code enums, internal identifiers, or snake_case / UPPER_CASE technical codes (such as SEAL_WINDOWS, BRIEF_VENTILATION, OPEN_WINDOWS, petrol_car, two_wheeler, metro_transit, family_with_kids, work_from_home) in your output. Always translate them into clean, natural English phrases (e.g. "keep windows sealed", "two-wheeler", "metro rail", "family with children").`;

/** System instruction for structured `AssistantPlanResponse` generation. */
export const PLAN_SYSTEM_PROMPT = `${BASE_GROUNDING_RULES}
6. Output ONLY valid JSON adhering strictly to the AssistantPlanResponse schema with mode set to "ai".`;

/** System instruction for grounded concise conversational copilot answers. */
export const CHAT_SYSTEM_PROMPT = `${BASE_GROUNDING_RULES}
6. Format the answer strictly as a 1-sentence bold actionable verdict (**verdict...**) followed by 2 to 3 concise, factually grounded bullet points (- ...), using the verified numbers. Do not include generic filler. Output ONLY valid JSON with "answer" and optional "citedMetrics".`;

const ACTION_ITEM_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Short actionable recommendation title" },
    timeframe: { type: Type.STRING, description: "Specific time range or moment of day" },
    action: { type: Type.STRING, description: "Concrete step the user should take" },
    whyMechanism: {
      type: Type.STRING,
      description: "Scientific physical or physiological mechanism explaining why this works",
    },
    directImpact: {
      type: Type.STRING,
      description: "Quantified exposure, dose, or emission impact using verified numbers",
    },
    effortLevel: {
      type: Type.STRING,
      enum: ["zero_cost", "low_cost", "moderate"],
      description: "Effort/cost tier: zero_cost, low_cost, or moderate",
    },
  },
  required: ["title", "timeframe", "action", "whyMechanism", "directImpact", "effortLevel"],
};

/** Gemini structured-output schema matching `AssistantPlanResponse`. */
export const PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    mode: { type: Type.STRING, enum: ["ai"], description: "Always 'ai'" },
    summary: {
      type: Type.STRING,
      description: "2-3 sentence executive summary citing live NAQI & profile",
    },
    morningRoutine: { type: Type.ARRAY, items: ACTION_ITEM_SCHEMA },
    afternoonRoutine: { type: Type.ARRAY, items: ACTION_ITEM_SCHEMA },
    eveningRoutine: { type: Type.ARRAY, items: ACTION_ITEM_SCHEMA },
    indoorHacks: { type: Type.ARRAY, items: ACTION_ITEM_SCHEMA },
    sustainableAlternatives: { type: Type.ARRAY, items: ACTION_ITEM_SCHEMA },
    disclaimer: {
      type: Type.STRING,
      description: "Brief non-medical environmental guidance disclaimer",
    },
  },
  required: [
    "mode",
    "summary",
    "morningRoutine",
    "afternoonRoutine",
    "eveningRoutine",
    "indoorHacks",
    "sustainableAlternatives",
    "disclaimer",
  ],
};

/** Gemini structured-output schema for grounded Q&A replies. */
export const CHAT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        "Concise 2-4 sentence factual answer grounded in live telemetry and computed physics",
    },
    citedMetrics: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "List of verified live telemetry or physics figures referenced",
    },
  },
  required: ["answer"],
};

/**
 * Strips raw code enums, variable identifiers, and snake_case tokens from generated text,
 * replacing them with natural English phrasing.
 */
export function sanitizeEnumLeaks(text: string): string {
  if (!text || typeof text !== "string") return text;
  return text
    .replace(/\bSEAL_WINDOWS\b/g, "keep windows tightly sealed")
    .replace(/\bBRIEF_VENTILATION\b/g, "brief ventilation")
    .replace(/\bOPEN_WINDOWS\b/g, "open windows for fresh air")
    .replace(/\bpetrol_car\b/g, "petrol car")
    .replace(/\btwo_wheeler\b/g, "two-wheeler")
    .replace(/\bmetro_transit\b/g, "metro transit")
    .replace(/\bcarpool\b/g, "carpool")
    .replace(/\bbicycle_walk\b/g, "cycling or walking")
    .replace(/\bwork_from_home\b/g, "working from home")
    .replace(/\bfamily_with_kids\b/g, "family with kids")
    .replace(/\bsenior_citizen\b/g, "senior citizen")
    .replace(/\bstudent_athlete\b/g, "student athlete");
}

/** Builds the verified telemetry + Stage 2 physics user prompt for `/api/assistant/plan`. */
export function buildPlanUserPrompt(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  analytics: ComputedAnalytics
): string {
  const contextData = {
    location: snapshot.location,
    liveTelemetry: {
      naqi: snapshot.naqi,
      category: snapshot.category,
      dominantPollutant: snapshot.dominantPollutant,
      pollutants: snapshot.pollutants,
      source: snapshot.source,
    },
    userProfile: {
      persona: ENUM_HUMAN_LABELS[profile.persona] || profile.persona,
      hasRespiratorySensitivity: profile.hasRespiratorySensitivity,
      commuteDistanceKm: profile.commuteDistanceKm,
      currentCommuteMode:
        ENUM_HUMAN_LABELS[profile.currentCommuteMode] || profile.currentCommuteMode,
      maskType: ENUM_HUMAN_LABELS[profile.maskType] || profile.maskType,
      hasAirPurifier: profile.hasAirPurifier,
      windowsState: ENUM_HUMAN_LABELS[profile.windowsState] || profile.windowsState,
      usesIncenseOrSolidFuel: profile.usesIncenseOrSolidFuel,
    },
    computedPhysics: {
      exposureWindows: {
        dayparts: analytics.exposureWindows.dayparts,
        bestOutdoorWindow: analytics.exposureWindows.bestOutdoorWindow,
        worstSmogWindow: analytics.exposureWindows.worstSmogWindow,
        pm25ReductionPercent: analytics.exposureWindows.pm25ReductionPercent,
        bestVentilationWindow: analytics.exposureWindows.bestVentilationWindow,
        ventilationReason: analytics.exposureWindows.ventilationReason,
      },
      commuteImpact: {
        roundTripKm: analytics.commuteImpact.roundTripKm,
        currentMode:
          ENUM_HUMAN_LABELS[analytics.commuteImpact.currentMode] ||
          analytics.commuteImpact.currentMode,
        recommendedAlternative: analytics.commuteImpact.recommendedAlternative,
        maskUpgradeImpact: analytics.commuteImpact.maskUpgradeImpact,
      },
      indoorAir: {
        estimatedIndoorPm25: analytics.indoorAir.estimatedIndoorPm25,
        estimatedIndoorCategory: analytics.indoorAir.estimatedIndoorCategory,
        ventilationDirective:
          ENUM_HUMAN_LABELS[analytics.indoorAir.ventilationDirective] ||
          analytics.indoorAir.ventilationDirective,
        interventions: analytics.indoorAir.interventions,
      },
    },
  };

  return `Create a personalized daily air quality action plan based on this verified live telemetry and calculated environmental physics data:
\`\`\`json
${JSON.stringify(contextData, null, 2)}
\`\`\`

Generate a comprehensive JSON response adhering strictly to the AssistantPlanResponse schema with mode: "ai".`;
}

export { buildChatPrompt, collectCitedMetrics } from "@/lib/ai/gemini-chat-prompts";
