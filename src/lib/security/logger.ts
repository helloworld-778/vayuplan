/**
 * Structured, secret-redacting application logger.
 *
 * Automatically scrubs API keys (`GEMINI_API_KEY`, `WAQI_API_TOKEN`, `?key=...`,
 * `token=...`, `AIza...`, Bearer headers) before writing logs to `console`.
 */

import { sanitizeString } from "@/lib/security/sanitize";

type LogMetadata = Record<string, unknown>;

const SENSITIVE_KEY_FIELDS = new Set([
  "apikey",
  "api_key",
  "token",
  "secret",
  "authorization",
  "password",
]);

function readEnvSecret(name: string): string | null {
  if (typeof process === "undefined" || !process.env) return null;
  const val = process.env[name]?.trim();
  return val && val.length > 0 ? val : null;
}

/**
 * Redacts known API keys, query credentials, and secret token patterns from a string.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return input;
  let safe = input;

  const envSecrets = [readEnvSecret("GEMINI_API_KEY"), readEnvSecret("WAQI_API_TOKEN")];
  for (const secret of envSecrets) {
    if (secret) {
      safe = safe.split(secret).join("[REDACTED]");
    }
  }

  safe = safe
    .replace(/([?&](?:key|token|apiKey)=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, "[REDACTED_API_KEY]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]");

  return sanitizeString(safe, 800) || "";
}

function redactUnknown(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[TRUNCATED]";
  if (typeof value === "string") {
    return redactSensitiveText(value);
  }
  if (value instanceof Error) {
    return redactSensitiveText(value.message || value.name || "Error");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactUnknown(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const cleaned: LogMetadata = {};
    for (const [k, v] of Object.entries(value as LogMetadata)) {
      if (SENSITIVE_KEY_FIELDS.has(k.toLowerCase())) {
        cleaned[k] = "[REDACTED]";
      } else {
        cleaned[k] = redactUnknown(v, depth + 1);
      }
    }
    return cleaned;
  }
  return value;
}

function buildStructuredMeta(
  level: "info" | "warn" | "error",
  payload: LogMetadata | string
): LogMetadata {
  const base: LogMetadata = {
    timestamp: new Date().toISOString(),
    level,
  };
  if (typeof payload === "string") {
    return { ...base, message: redactSensitiveText(payload) };
  }
  return { ...base, ...(redactUnknown(payload) as LogMetadata) };
}

/** Application logger with automatic credential scrubbing and structured fields. */
export const logger = {
  /** Emits an informational structured log event. */
  info(tag: string, payload: LogMetadata | string): void {
    console.info(tag, buildStructuredMeta("info", payload));
  },

  /** Emits a warning structured log event with secrets redacted. */
  warn(tag: string, payload: LogMetadata | string): void {
    console.warn(tag, buildStructuredMeta("warn", payload));
  },

  /** Emits an error structured log event with secrets redacted. */
  error(tag: string, payload: LogMetadata | string): void {
    console.error(tag, buildStructuredMeta("error", payload));
  },
};
