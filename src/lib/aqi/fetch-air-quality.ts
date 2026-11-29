/**
 * Pan-India Live Air Quality Telemetry Engine.
 *
 * Merges CPCB / WAQI physical ground monitor stations with Open-Meteo CAMS atmospheric
 * modeling and computes both 24-hour rolling CPCB NAQI and 1-hour spike indices.
 */

import {
  AirQualitySnapshot,
  PollutantReadings,
  PollutantSourceType,
  ResolvedLocation,
} from "@/types/air-quality";
import { calculateNaqi } from "@/lib/aqi/naqi";
import { epaAqiToPm10UgM3, epaAqiToPm25UgM3 } from "@/lib/aqi/waqi-convert";
import {
  OpenMeteoAqResponse,
  WaqiResponse,
  computeRollingSummaryAndForecast,
  resolveObservationFreshness,
} from "@/lib/aqi/rolling-naqi";
import { MemoryCache } from "@/lib/security/cache";
import { getWaqiApiToken } from "@/lib/security/env";
import { logger } from "@/lib/security/logger";

const TELEMETRY_CACHE_TTL_MS = 900000;
const TELEMETRY_CACHE_MAX_ENTRIES = 200;
const OPEN_METEO_TIMEOUT_MS = 8000;
const WAQI_TIMEOUT_MS = 5000;
const WAQI_FRESHNESS_MAX_SECONDS = 6 * 3600;
const EARTH_RADIUS_KM = 6371;

/** Error thrown when both Open-Meteo CAMS and WAQI ground stations are unreachable. */
export class TelemetryUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TelemetryUnavailableError";
  }
}

const telemetryCache = new MemoryCache<AirQualitySnapshot>(
  TELEMETRY_CACHE_TTL_MS,
  TELEMETRY_CACHE_MAX_ENTRIES
);

/** Computes a coordinate-rounded cache key (`~1.1 km` resolution) for telemetry snapshots. */
export function getTelemetryCacheKey(lat: number, lon: number): string {
  return `aqi_${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

/** Calculates great-circle Haversine distance between two WGS84 coordinates in km. */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(1));
}

async function fetchOpenMeteoTelemetry(
  lat: number,
  lon: number
): Promise<OpenMeteoAqResponse | null> {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(
    lat
  )}&longitude=${encodeURIComponent(
    lon
  )}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&hourly=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=Asia%2FKolkata&past_days=1&forecast_days=2`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(OPEN_METEO_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as OpenMeteoAqResponse;
  } catch (err) {
    logger.warn("[VayuPlan Telemetry]", {
      provider: "open-meteo",
      lat,
      lon,
      error: err,
    });
    return null;
  }
}

async function fetchWaqiTelemetry(lat: number, lon: number): Promise<WaqiResponse | null> {
  const waqiToken = getWaqiApiToken();
  if (!waqiToken) return null;

  try {
    const res = await fetch(`https://api.waqi.info/feed/geo:${lat};${lon}/?token=${waqiToken}`, {
      signal: AbortSignal.timeout(WAQI_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as WaqiResponse;
  } catch (err) {
    logger.warn("[VayuPlan Telemetry]", {
      provider: "waqi",
      lat,
      lon,
      error: err,
    });
    return null;
  }
}

/**
 * Fetches live atmospheric telemetry for an Indian location.
 * Merges fresh WAQI ground station particulate measurements with Open-Meteo CAMS
 * multi-pollutant series and 48-hour hourly forecasts.
 */
export async function fetchLiveAirQuality(location: ResolvedLocation): Promise<AirQualitySnapshot> {
  const cacheKey = getTelemetryCacheKey(location.lat, location.lon);
  const cached = telemetryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const { lat, lon } = location;
  const [openMeteoData, waqiData] = await Promise.all([
    fetchOpenMeteoTelemetry(lat, lon),
    fetchWaqiTelemetry(lat, lon),
  ]);

  if (!openMeteoData && !waqiData) {
    throw new TelemetryUnavailableError(
      `Unable to retrieve air quality telemetry for ${location.name}. Both ground stations and atmospheric models were unreachable.`
    );
  }

  let currentPm25: number | null = openMeteoData?.current?.pm2_5 ?? null;
  let currentPm10: number | null = openMeteoData?.current?.pm10 ?? null;
  const currentNo2: number | null = openMeteoData?.current?.nitrogen_dioxide ?? null;
  const currentO3: number | null = openMeteoData?.current?.ozone ?? null;
  const currentCo: number | null = openMeteoData?.current?.carbon_monoxide ?? null;
  const currentSo2: number | null = openMeteoData?.current?.sulphur_dioxide ?? null;

  let source = "Open-Meteo CAMS Air Quality Model";
  let stationName = `${location.name} Grid Telemetry`;
  let isFallback = true;
  let stationCoords: { lat: number; lon: number } | undefined;
  let stationDistanceKm: number | undefined;

  const hasWaqiData =
    waqiData && waqiData.status === "ok" && waqiData.data?.iaqi?.pm25?.v !== undefined;

  if (hasWaqiData && waqiData.data) {
    const waqiTimeSec = waqiData.data.time?.v;
    const isFresh =
      !waqiTimeSec || Math.abs(Date.now() / 1000 - waqiTimeSec) < WAQI_FRESHNESS_MAX_SECONDS;

    if (isFresh) {
      const epaPm25 = waqiData.data.iaqi?.pm25?.v;
      if (epaPm25 !== undefined) {
        currentPm25 = epaAqiToPm25UgM3(epaPm25);
      }
      if (waqiData.data.iaqi?.pm10?.v !== undefined) {
        currentPm10 = epaAqiToPm10UgM3(waqiData.data.iaqi.pm10.v);
      }

      source = "CPCB/WAQI Ground Station + Open-Meteo Hourly Model";
      stationName = waqiData.data.city?.name || stationName;
      isFallback = false;

      const geo = waqiData.data.city?.geo;
      if (
        Array.isArray(geo) &&
        geo.length >= 2 &&
        typeof geo[0] === "number" &&
        typeof geo[1] === "number" &&
        isFinite(geo[0]) &&
        isFinite(geo[1])
      ) {
        stationCoords = { lat: geo[0], lon: geo[1] };
        stationDistanceKm = calculateHaversineDistanceKm(lat, lon, geo[0], geo[1]);
      }
    }
  }

  const { stationObservedAt, isDataDelayed } = resolveObservationFreshness(
    isFallback,
    waqiData,
    openMeteoData
  );

  const pollutantSources: Partial<Record<keyof PollutantReadings, PollutantSourceType>> = {
    pm25: !isFallback ? "ground_station" : "cams_model",
    pm10:
      !isFallback && waqiData?.data?.iaqi?.pm10?.v !== undefined ? "ground_station" : "cams_model",
    no2: "cams_model",
    o3: "cams_model",
    co: "cams_model",
    so2: "cams_model",
  };

  const instantaneousPollutants: PollutantReadings = {
    pm25: currentPm25,
    pm10: currentPm10,
    no2: currentNo2,
    o3: currentO3,
    co: currentCo,
    so2: currentSo2,
  };

  const instantaneousNaqiResult = calculateNaqi(instantaneousPollutants);
  const { finalNaqi, finalCategory, finalDominant, averagingBasis, hourlyForecast } =
    computeRollingSummaryAndForecast(
      openMeteoData,
      instantaneousPollutants,
      instantaneousNaqiResult
    );

  const snapshot: AirQualitySnapshot = {
    location,
    naqi: finalNaqi,
    dominantPollutant: finalDominant,
    category: finalCategory,
    pollutants: instantaneousPollutants,
    hourlyForecast,
    source,
    stationName,
    fetchedAt: new Date().toISOString(),
    isFallback,
    instantaneousNaqi: instantaneousNaqiResult.naqi,
    averagingBasis,
    stationObservedAt,
    isDataDelayed,
    ...(stationCoords ? { stationCoords } : {}),
    ...(stationDistanceKm !== undefined ? { stationDistanceKm } : {}),
    pollutantSources,
  };

  telemetryCache.set(cacheKey, snapshot);
  return snapshot;
}
