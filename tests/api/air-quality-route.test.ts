import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/air-quality/route";
import { TelemetryUnavailableError } from "@/lib/aqi/fetch-air-quality";
import { globalRateLimiter } from "@/lib/security/rate-limit";

const mockFetchLiveAirQuality = vi.fn();

vi.mock("@/lib/aqi/fetch-air-quality", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/aqi/fetch-air-quality")>();
  return {
    ...actual,
    fetchLiveAirQuality: (...args: unknown[]) => mockFetchLiveAirQuality(...args),
  };
});

describe("GET /api/air-quality Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalRateLimiter.clear();
  });

  it("returns 200 live telemetry snapshot for valid Indian coordinates", async () => {
    const snapshot = {
      location: { name: "New Delhi", state: "Delhi", country: "India", lat: 28.6139, lon: 77.209 },
      naqi: 215,
      category: "Poor",
    };
    mockFetchLiveAirQuality.mockResolvedValueOnce(snapshot);

    const req = new NextRequest(
      "http://localhost:3000/api/air-quality?lat=28.6139&lon=77.209&name=New+Delhi&state=Delhi",
      { headers: { "x-forwarded-for": "10.20.1.1" } }
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(snapshot);
    expect(mockFetchLiveAirQuality).toHaveBeenCalledWith({
      name: "New Delhi",
      state: "Delhi",
      country: "India",
      lat: 28.6139,
      lon: 77.209,
    });
  });

  it("returns 400 INVALID_COORDINATES for non-numeric query parameters", async () => {
    const req = new NextRequest("http://localhost:3000/api/air-quality?lat=notanumber&lon=77.2", {
      headers: { "x-forwarded-for": "10.20.1.2" },
    });
    const res = await GET(req);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("INVALID_COORDINATES");
  });

  it("returns 400 OUT_OF_BOUNDS for coordinates outside India", async () => {
    const req = new NextRequest("http://localhost:3000/api/air-quality?lat=51.5074&lon=-0.1278", {
      headers: { "x-forwarded-for": "10.20.1.3" },
    });
    const res = await GET(req);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("OUT_OF_BOUNDS");
  });

  it("returns 503 TELEMETRY_UNAVAILABLE when all upstream telemetry feeds fail", async () => {
    mockFetchLiveAirQuality.mockRejectedValueOnce(
      new TelemetryUnavailableError("Both WAQI and Open-Meteo unreachable.")
    );

    const req = new NextRequest("http://localhost:3000/api/air-quality?lat=28.6&lon=77.2", {
      headers: { "x-forwarded-for": "10.20.1.4" },
    });
    const res = await GET(req);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      error: "Both WAQI and Open-Meteo unreachable.",
      code: "TELEMETRY_UNAVAILABLE",
    });
  });

  it("returns 502 TELEMETRY_ERROR for unexpected non-availability exceptions", async () => {
    mockFetchLiveAirQuality.mockRejectedValueOnce(new Error("Unexpected parser crash"));

    const req = new NextRequest("http://localhost:3000/api/air-quality?lat=19.07&lon=72.87", {
      headers: { "x-forwarded-for": "10.20.1.5" },
    });
    const res = await GET(req);
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe("TELEMETRY_ERROR");
  });

  it("enforces 30 req/min rate limit with HTTP 429 and Retry-After header", async () => {
    mockFetchLiveAirQuality.mockResolvedValue({ naqi: 85 });

    for (let i = 0; i < 30; i++) {
      const okReq = new NextRequest("http://localhost:3000/api/air-quality?lat=12.97&lon=77.59", {
        headers: { "x-forwarded-for": "10.20.1.99" },
      });
      const okRes = await GET(okReq);
      expect(okRes.status).toBe(200);
    }

    const limitedReq = new NextRequest(
      "http://localhost:3000/api/air-quality?lat=12.97&lon=77.59",
      { headers: { "x-forwarded-for": "10.20.1.99" } }
    );
    const limitedRes = await GET(limitedReq);
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("Retry-After")).toBeTruthy();
    expect((await limitedRes.json()).code).toBe("RATE_LIMITED");
  });
});
