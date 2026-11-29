import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { extractApiError, fetchJsonSafe } from "@/lib/http/fetch-json";
import { logger, redactSensitiveText } from "@/lib/security/logger";

describe("HTTP fetch-json & Secret-Redacting Logger", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.WAQI_API_TOKEN;
  });

  describe("extractApiError & fetchJsonSafe", () => {
    it("extracts explicit JSON error message from non-OK response", async () => {
      const res = new Response(JSON.stringify({ error: "Coordinates outside India." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });

      await expect(extractApiError(res, "Default error")).resolves.toBe(
        "Coordinates outside India."
      );
    });

    it("falls back to caller message when error body is not valid JSON", async () => {
      const res = new Response("Upstream Bad Gateway", { status: 502 });
      await expect(extractApiError(res, "Telemetry service failed.")).resolves.toBe(
        "Telemetry service failed."
      );
    });

    it("resolves parsed JSON payload when response.ok is true", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, city: "New Delhi" }), { status: 200 })
      );

      const data = await fetchJsonSafe<{ ok: boolean; city: string }>("/api/health");
      expect(data).toEqual({ ok: true, city: "New Delhi" });
    });

    it("throws extracted error message when response status is non-OK", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Rate limited" }), { status: 429 })
      );

      await expect(fetchJsonSafe("/api/air-quality", undefined, "Fallback")).rejects.toThrow(
        "Rate limited"
      );
    });
  });

  describe("redactSensitiveText & logger", () => {
    it("redacts configured environment secrets, URL tokens, AIza keys, and Bearer headers", () => {
      process.env.GEMINI_API_KEY = "super-secret-gemini-value";
      process.env.WAQI_API_TOKEN = "waqi-live-token-99";

      const dirty =
        "Failed calling https://api.waqi.info/feed?token=waqi-live-token-99&key=myParamKey with super-secret-gemini-value AIzaSyABC1234567890XYZ Bearer tok_abc.def";
      const safe = redactSensitiveText(dirty);

      expect(safe).not.toContain("super-secret-gemini-value");
      expect(safe).not.toContain("waqi-live-token-99");
      expect(safe).not.toContain("myParamKey");
      expect(safe).not.toContain("AIzaSyABC1234567890XYZ");
      expect(safe).not.toContain("tok_abc.def");
      expect(safe).toContain("[REDACTED]");
    });

    it("scrubs sensitive metadata keys before emitting structured console logs", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

      logger.info("[VayuPlan Test]", "Ping check");
      expect(infoSpy).toHaveBeenCalledWith(
        "[VayuPlan Test]",
        expect.objectContaining({ level: "info", message: "Ping check" })
      );

      logger.warn("[VayuPlan Security]", {
        apiKey: "secret-key-123",
        token: "tok-999",
        nested: { authorization: "Bearer my-jwt-secret", detail: "AIzaSySecretKey1234567" },
      });

      expect(warnSpy).toHaveBeenCalledWith(
        "[VayuPlan Security]",
        expect.objectContaining({
          level: "warn",
          apiKey: "[REDACTED]",
          token: "[REDACTED]",
          nested: expect.objectContaining({
            authorization: "[REDACTED]",
            detail: "[REDACTED_API_KEY]",
          }),
        })
      );
    });
  });
});
