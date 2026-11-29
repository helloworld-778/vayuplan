import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/locations/route";
import { globalRateLimiter } from "@/lib/security/rate-limit";

const mockSearch = vi.fn();
const mockReverse = vi.fn();

vi.mock("@/lib/aqi/geocode", () => ({
  searchIndianLocations: (...args: unknown[]) => mockSearch(...args),
  reverseGeocodeIndia: (...args: unknown[]) => mockReverse(...args),
}));

describe("GET /api/locations Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalRateLimiter.clear();
  });

  it("returns matching Indian locations for valid forward query ?q=", async () => {
    const sample = [
      { name: "Jaipur", state: "Rajasthan", country: "India", lat: 26.9124, lon: 75.7873 },
    ];
    mockSearch.mockResolvedValueOnce(sample);

    const req = new NextRequest("http://localhost:3000/api/locations?q=Jaipur", {
      headers: { "x-forwarded-for": "10.10.1.1" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: sample });
    expect(mockSearch).toHaveBeenCalledWith("Jaipur");
  });

  it("resolves reverse geocoding when valid lat & lon are provided", async () => {
    const pune = {
      name: "Pune",
      state: "Maharashtra",
      country: "India",
      lat: 18.5204,
      lon: 73.8567,
    };
    mockReverse.mockResolvedValueOnce(pune);

    const req = new NextRequest("http://localhost:3000/api/locations?lat=18.5204&lon=73.8567", {
      headers: { "x-forwarded-for": "10.10.1.2" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ location: pune });
    expect(mockReverse).toHaveBeenCalledWith(18.5204, 73.8567);
  });

  it("returns 400 BAD_REQUEST for too-short ?q= parameter", async () => {
    const req = new NextRequest("http://localhost:3000/api/locations?q=a", {
      headers: { "x-forwarded-for": "10.10.1.3" },
    });
    const res = await GET(req);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("BAD_REQUEST");
  });

  it("returns 400 MISSING_PARAMETERS when neither q nor lat/lon is supplied", async () => {
    const req = new NextRequest("http://localhost:3000/api/locations", {
      headers: { "x-forwarded-for": "10.10.1.4" },
    });
    const res = await GET(req);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("MISSING_PARAMETERS");
  });

  it("returns 502 GEOCODE_ERROR when geocoding provider throws", async () => {
    mockSearch.mockRejectedValueOnce(new Error("Geocoding upstream down"));

    const req = new NextRequest("http://localhost:3000/api/locations?q=Delhi", {
      headers: { "x-forwarded-for": "10.10.1.5" },
    });
    const res = await GET(req);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: "Geocoding upstream down",
      code: "GEOCODE_ERROR",
    });
  });

  it("enforces 40 req/min rate limit with HTTP 429 and Retry-After header", async () => {
    mockSearch.mockResolvedValue([]);
    for (let i = 0; i < 40; i++) {
      const okReq = new NextRequest("http://localhost:3000/api/locations?q=Pune", {
        headers: { "x-forwarded-for": "10.10.1.99" },
      });
      const okRes = await GET(okReq);
      expect(okRes.status).toBe(200);
    }

    const limitedReq = new NextRequest("http://localhost:3000/api/locations?q=Pune", {
      headers: { "x-forwarded-for": "10.10.1.99" },
    });
    const limitedRes = await GET(limitedReq);
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("Retry-After")).toBeTruthy();
    expect((await limitedRes.json()).code).toBe("RATE_LIMITED");
  });
});
