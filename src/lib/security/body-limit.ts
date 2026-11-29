/**
 * HTTP JSON request body parser enforcing strict `Content-Type` (`application/json`)
 * and UTF-8 payload byte-size ceiling (default 64 KB) to prevent memory exhaustion.
 */

import { NextRequest, NextResponse } from "next/server";

/** Default maximum allowed JSON request body size in bytes (64 KB). */
export const MAX_JSON_BODY_BYTES = 64 * 1024;

export type JsonBodyParseResult =
  { ok: true; data: unknown } | { ok: false; response: NextResponse };

function isJsonMediaType(headerValue: string | null): boolean {
  if (!headerValue) return false;
  const mediaType = headerValue.split(";")[0]?.trim().toLowerCase() ?? "";
  return mediaType === "application/json" || mediaType.endsWith("+json");
}

/**
 * Validates `Content-Type`, checks declared and actual UTF-8 byte length against
 * `maxBytes`, and safely parses the request JSON payload.
 *
 * Returns `415 Unsupported Media Type`, `413 Payload Too Large`, or `400 Invalid JSON`
 * responses directly when validation fails.
 */
export async function parseJsonBodyWithLimit(
  req: NextRequest,
  maxBytes: number = MAX_JSON_BODY_BYTES
): Promise<JsonBodyParseResult> {
  const contentType = req.headers.get("content-type");
  if (!isJsonMediaType(contentType)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Unsupported Media Type. Expected 'application/json'.",
          code: "UNSUPPORTED_MEDIA_TYPE",
        },
        { status: 415 }
      ),
    };
  }

  const contentLengthRaw = req.headers.get("content-length");
  if (contentLengthRaw) {
    const declaredBytes = Number(contentLengthRaw);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: `Request payload exceeds maximum size of ${Math.round(maxBytes / 1024)} KB.`,
            code: "PAYLOAD_TOO_LARGE",
          },
          { status: 413 }
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unable to read request body.", code: "INVALID_JSON" },
        { status: 400 }
      ),
    };
  }

  const actualBytes = new TextEncoder().encode(rawText).byteLength;
  if (actualBytes > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Request payload exceeds maximum size of ${Math.round(maxBytes / 1024)} KB.`,
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413 }
      ),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Malformed JSON payload.", code: "INVALID_JSON" },
        { status: 400 }
      ),
    };
  }
}
