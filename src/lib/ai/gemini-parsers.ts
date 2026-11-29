/**
 * Resilient JSON parsing, markdown code-fence stripping, and schema normalization helpers
 * for Gemini plan and Q&A outputs.
 */

import { z } from "zod";
import { DEFAULT_DISCLAIMER, sanitizeEnumLeaks } from "@/lib/ai/gemini-prompts";

/** Validated structure for conversational Gemini Q&A JSON replies. */
export const ChatJsonSchema = z.object({
  answer: z.string().trim().min(1),
  citedMetrics: z.array(z.string().trim().min(1)).optional(),
});

/** Error indicating malformed or unparseable model JSON output. */
export class InvalidJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidJsonError";
  }
}

/**
 * Strips leading/trailing markdown code fences (e.g. ```json ... ```).
 */
export function stripCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json|JSON)?\s*\r?\n?([\s\S]*?)\r?\n?```$/);
  if (fenced) {
    return fenced[1].trim();
  }
  return trimmed
    .replace(/^```(?:json|JSON)?\s*\r?\n?/i, "")
    .replace(/\r?\n?```\s*$/, "")
    .trim();
}

/**
 * Parses a JSON object from model output, recovering cleanly from fenced code blocks
 * or explanatory prose wrapping a JSON object.
 */
export function parseJsonPayload(rawText: string): unknown {
  const cleaned = stripCodeFences(rawText);

  try {
    return JSON.parse(cleaned);
  } catch {
    const innerFence = rawText.match(/```(?:json|JSON)?\s*\r?\n?([\s\S]*?)\r?\n?```/);
    if (innerFence) {
      try {
        return JSON.parse(innerFence[1].trim());
      } catch {
        // Fall through to brace extraction
      }
    }

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // Fall through to error
      }
    }

    throw new InvalidJsonError("Unable to parse valid JSON object from Gemini response.");
  }
}

function normalizeLookupKey(key: string): string {
  return key.toLowerCase().replace(/[_\s-]+/g, "");
}

function remapObjectKeys(raw: unknown, keyMap: Record<string, string>): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const canonical = keyMap[normalizeLookupKey(k)] || k.trim();
    if (!(canonical in out) || out[canonical] === undefined || out[canonical] === null) {
      out[canonical] = v;
    }
  }
  return out;
}

function normalizeEffortLevel(val: unknown): unknown {
  if (typeof val !== "string") return val;
  const normalized = val
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (/^(zero|free|none|0|no)(_cost|_effort)?$/.test(normalized)) {
    return "zero_cost";
  }
  if (/^(low|minimal|minor|cheap)(_cost|_effort)?$/.test(normalized)) {
    return "low_cost";
  }
  if (/^(moderate|medium|mid)(_cost|_investment|_effort)?$/.test(normalized)) {
    return "moderate";
  }
  return normalized;
}

const ACTION_KEY_MAP: Record<string, string> = {
  title: "title",
  timeframe: "timeframe",
  action: "action",
  whymechanism: "whyMechanism",
  mechanism: "whyMechanism",
  why: "whyMechanism",
  directimpact: "directImpact",
  impact: "directImpact",
  effortlevel: "effortLevel",
  effort: "effortLevel",
};

function normalizeActionArray(raw: unknown): unknown {
  if (raw === null || raw === undefined) return [];
  if (!Array.isArray(raw)) return raw;

  return raw.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return item;
    }
    const mapped = remapObjectKeys(item, ACTION_KEY_MAP);
    return {
      title:
        typeof mapped.title === "string" ? sanitizeEnumLeaks(mapped.title.trim()) : mapped.title,
      timeframe:
        typeof mapped.timeframe === "string"
          ? sanitizeEnumLeaks(mapped.timeframe.trim()) || "Today"
          : mapped.timeframe,
      action:
        typeof mapped.action === "string" ? sanitizeEnumLeaks(mapped.action.trim()) : mapped.action,
      whyMechanism:
        typeof mapped.whyMechanism === "string"
          ? sanitizeEnumLeaks(mapped.whyMechanism.trim())
          : mapped.whyMechanism,
      directImpact:
        typeof mapped.directImpact === "string"
          ? sanitizeEnumLeaks(mapped.directImpact.trim())
          : mapped.directImpact,
      effortLevel: normalizeEffortLevel(mapped.effortLevel),
    };
  });
}

const PLAN_KEY_MAP: Record<string, string> = {
  mode: "mode",
  summary: "summary",
  morningroutine: "morningRoutine",
  afternoonroutine: "afternoonRoutine",
  eveningroutine: "eveningRoutine",
  indoorhacks: "indoorHacks",
  sustainablealternatives: "sustainableAlternatives",
  disclaimer: "disclaimer",
};

/** Normalizes casing and field aliases in an unvalidated Gemini plan JSON object. */
export function normalizePlanPayload(raw: unknown, modelUsed: string): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidJsonError("Plan payload must be a JSON object.");
  }

  const mapped = remapObjectKeys(raw, PLAN_KEY_MAP);
  const rawSummary = typeof mapped.summary === "string" ? mapped.summary.trim() : mapped.summary;
  const summary = typeof rawSummary === "string" ? sanitizeEnumLeaks(rawSummary) : rawSummary;
  const disclaimer =
    typeof mapped.disclaimer === "string" && mapped.disclaimer.trim().length > 0
      ? mapped.disclaimer.trim()
      : DEFAULT_DISCLAIMER;

  return {
    mode: "ai",
    modelUsed,
    summary,
    morningRoutine: normalizeActionArray(mapped.morningRoutine),
    afternoonRoutine: normalizeActionArray(mapped.afternoonRoutine),
    eveningRoutine: normalizeActionArray(mapped.eveningRoutine),
    indoorHacks: normalizeActionArray(mapped.indoorHacks),
    sustainableAlternatives: normalizeActionArray(mapped.sustainableAlternatives),
    disclaimer,
  };
}

const CHAT_KEY_MAP: Record<string, string> = {
  answer: "answer",
  response: "answer",
  reply: "answer",
  summary: "answer",
  text: "answer",
  citedmetrics: "citedMetrics",
};

/** Normalizes field aliases and sanitizes enums in an unvalidated Gemini chat payload. */
export function normalizeChatPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidJsonError("Chat payload must be a JSON object.");
  }

  const mapped = remapObjectKeys(raw, CHAT_KEY_MAP);
  const rawAnswer = typeof mapped.answer === "string" ? mapped.answer.trim() : mapped.answer;
  const answer = typeof rawAnswer === "string" ? sanitizeEnumLeaks(rawAnswer) : rawAnswer;

  return {
    answer,
    citedMetrics: Array.isArray(mapped.citedMetrics)
      ? mapped.citedMetrics
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => sanitizeEnumLeaks(item.trim()))
      : undefined,
  };
}
