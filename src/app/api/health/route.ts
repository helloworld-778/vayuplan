import { NextResponse } from "next/server";
import { getGeminiModel, hasGeminiApiKey, hasWaqiApiToken } from "@/lib/security/env";

export const dynamic = "force-dynamic";

/**
 * `GET /api/health`
 * Reports safe, non-secret configuration diagnostics for external upstream providers.
 */
export async function GET() {
  return NextResponse.json(
    {
      hasGeminiKey: hasGeminiApiKey(),
      geminiModel: getGeminiModel(),
      hasWaqiToken: hasWaqiApiToken(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
