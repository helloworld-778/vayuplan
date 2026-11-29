import { z } from "zod";

// ─── Persona & Household ────────────────────────────────────────────

export type PersonaType = "commuter" | "family_with_kids" | "senior_citizen" | "student_athlete";

export const PersonaTypeSchema = z.enum([
  "commuter",
  "family_with_kids",
  "senior_citizen",
  "student_athlete",
]);

export type CommuteMode =
  "petrol_car" | "two_wheeler" | "metro_transit" | "carpool" | "bicycle_walk" | "work_from_home";

export const CommuteModeSchema = z.enum([
  "petrol_car",
  "two_wheeler",
  "metro_transit",
  "carpool",
  "bicycle_walk",
  "work_from_home",
]);

export type MaskType = "none" | "cloth" | "surgical" | "n95";

export const MaskTypeSchema = z.enum(["none", "cloth", "surgical", "n95"]);

export type WindowsState = "open" | "cracked" | "sealed";

export const WindowsStateSchema = z.enum(["open", "cracked", "sealed"]);

/** Personalized household commuter, exposure sensitivity, and indoor envelope profile. */
export interface HouseholdProfile {
  persona: PersonaType;
  hasRespiratorySensitivity: boolean;
  commuteDistanceKm: number;
  currentCommuteMode: CommuteMode;
  maskType: MaskType;
  hasAirPurifier: boolean;
  windowsState: WindowsState;
  usesIncenseOrSolidFuel: boolean;
}

export const HouseholdProfileSchema = z.object({
  persona: PersonaTypeSchema,
  hasRespiratorySensitivity: z.boolean(),
  commuteDistanceKm: z.number().nonnegative(),
  currentCommuteMode: CommuteModeSchema,
  maskType: MaskTypeSchema,
  hasAirPurifier: z.boolean(),
  windowsState: WindowsStateSchema,
  usesIncenseOrSolidFuel: z.boolean(),
});

// ─── Action Recommendation ──────────────────────────────────────────

export type EffortLevel = "zero_cost" | "low_cost" | "moderate";

export const EffortLevelSchema = z.enum(["zero_cost", "low_cost", "moderate"]);

/** Single grounded recommendation surfaced inside routine, indoor, or sustainable sections. */
export interface ActionRecommendation {
  title: string;
  timeframe: string;
  action: string;
  whyMechanism: string;
  directImpact: string;
  effortLevel: EffortLevel;
}

export const ActionRecommendationSchema = z.object({
  title: z.string().min(1),
  timeframe: z.string().min(1),
  action: z.string().min(1),
  whyMechanism: z.string().min(1),
  directImpact: z.string().min(1),
  effortLevel: EffortLevelSchema,
});

// ─── Assistant Plan Response ─────────────────────────────────────────

export type AssistantMode = "ai" | "deterministic_fallback";

export const AssistantModeSchema = z.enum(["ai", "deterministic_fallback"]);

export type FallbackReason =
  | "missing_api_key"
  | "quota_exceeded"
  | "model_not_found"
  | "timeout"
  | "invalid_json"
  | "upstream_error";

export const FallbackReasonSchema = z.enum([
  "missing_api_key",
  "quota_exceeded",
  "model_not_found",
  "timeout",
  "invalid_json",
  "upstream_error",
]);

/** Structured daily respiratory plan returned by `/api/assistant/plan`. */
export interface AssistantPlanResponse {
  mode: AssistantMode;
  fallbackReason?: FallbackReason;
  modelUsed?: string;
  summary: string;
  morningRoutine: ActionRecommendation[];
  afternoonRoutine: ActionRecommendation[];
  eveningRoutine: ActionRecommendation[];
  indoorHacks: ActionRecommendation[];
  sustainableAlternatives: ActionRecommendation[];
  disclaimer: string;
}

export const AssistantPlanResponseSchema = z.object({
  mode: AssistantModeSchema,
  fallbackReason: FallbackReasonSchema.optional(),
  modelUsed: z.string().min(1).optional(),
  summary: z.string().min(1),
  morningRoutine: z.array(ActionRecommendationSchema),
  afternoonRoutine: z.array(ActionRecommendationSchema),
  eveningRoutine: z.array(ActionRecommendationSchema),
  indoorHacks: z.array(ActionRecommendationSchema),
  sustainableAlternatives: z.array(ActionRecommendationSchema),
  disclaimer: z.string().min(1),
});
