/**
 * Pan-India Live Air Quality Telemetry Engine.
 *
 * Merges CPCB / WAQI physical ground monitor stations with Open-Meteo CAMS atmospheric modeling.
 * Evaluates all raw particulate and gas concentrations through official CPCB linear interpolation equations.
 * Calculates both 24-hour rolling CPCB NAQI and instantaneous 1-hour spike metrics.
 */

import {
  AirQualitySnapshot,
  AveragingBasis,
  HourlyAirPoint,
  PollutantReadings,
  PollutantSourceType,
  ResolvedLocation,
} from "@/types/air-quality";
import { calculateNaqi } from "@/lib/aqi/naqi";
import { epaAqiToPm10UgM3, epaAqiToPm25UgM3 } from "@/lib/aqi/waqi-convert";
import { MemoryCache } from "@/lib/security/cache";
import { getWaqiApiToken } from "@/lib/security/env";

export class TelemetryUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TelemetryUnavailableError";
  }
}

// 15-minute cache for telemetry snapshots
const telemetryCache = new MemoryCache<AirQualitySnapshot>(900000, 200);

export function getTelemetryCacheKey(lat: number, lon: number): string {
  return `aqi_${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

/**
 * Calculates great-circle Haversine distance between two coordinates in kilometers.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

interface OpenMeteoAqResponse {
  current?: {
    time?: string;
    pm10?: number | null;
    pm2_5?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
  };
  hourly?: {
    time?: string[];
    pm10?: (number | null)[];
    pm2_5?: (number | null)[];
    carbon_monoxide?: (number | null)[];
    nitrogen_dioxide?: (number | null)[];
    sulphur_dioxide?: (number | null)[];
    ozone?: (number | null)[];
  };
}

interface WaqiResponse {
  status: string;
  data?: {
    city?: {
      name?: string;
      geo?: [number, number];
    };
    time?: { v?: number; iso?: string };
    iaqi?: {
      pm25?: { v?: number };
      pm10?: { v?: number };
      no2?: { v?: number };
      so2?: { v?: number };
      co?: { v?: number };
      o3?: { v?: number };
    };
  };
}

function computeSliceMean(
  arr: (number | null)[],
  start: number,
  end: number,
  overrideLast?: number | null
): number | null {
  const slice = arr.slice(start, end);
  if (
    overrideLast !== undefined &&
    overrideLast !== null &&
    slice.length > 0
  ) {
    slice[slice.length - 1] = overrideLast;
  }
  const valid = slice.filter(
    (v): v is number => typeof v === "number" && isFinite(v)
  );
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return Number((sum / valid.length).toFixed(1));
}

/**
 * Fetches live atmospheric telemetry for an Indian location.
 * Uses WAQI ground stations when available and fresh (<6h), with Open-Meteo CAMS as reliable 48h fallback.
 */
export async function fetchLiveAirQuality(
  location: ResolvedLocation
): Promise<AirQualitySnapshot> {
  const cacheKey = getTelemetryCacheKey(location.lat, location.lon);
  const cached = telemetryCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const { lat, lon } = location;

  // 1. Prepare Open-Meteo Air Quality URL (past 24h + 48h forecast + current)
  const openMeteoUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(
    lat
  )}&longitude=${encodeURIComponent(
    lon
  )}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&hourly=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=Asia%2FKolkata&past_days=1&forecast_days=2`;

  const openMeteoPromise: Promise<OpenMeteoAqResponse | null> = fetch(
    openMeteoUrl,
    {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    }
  )
    .then(async (res) => {
      if (!res.ok) return null;
      return (await res.json()) as OpenMeteoAqResponse;
    })
    .catch((err) => {
      console.warn(
        `[Open-Meteo] fetch failed for (${lat}, ${lon}):`,
        (err as Error).message
      );
      return null;
    });

  // 2. Prepare WAQI ground station fetch (non-blocking parallel request)
  const waqiToken = getWaqiApiToken();
  const waqiPromise: Promise<WaqiResponse | null> = waqiToken
    ? fetch(`https://api.waqi.info/feed/geo:${lat};${lon}/?token=${waqiToken}`, {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: "application/json" },
      })
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as WaqiResponse;
        })
        .catch((err) => {
          console.warn(
            `[WAQI] fetch failed for (${lat}, ${lon}):`,
            (err as Error).message
          );
          return null;
        })
    : Promise.resolve(null);

  // Await parallel requests
  const [openMeteoData, waqiData] = await Promise.all([
    openMeteoPromise,
    waqiPromise,
  ]);

  if (!openMeteoData && !waqiData) {
    throw new TelemetryUnavailableError(
      `Unable to retrieve air quality telemetry for ${location.name}. Both ground stations and atmospheric models were unreachable.`
    );
  }

  // 3. Extract baseline instantaneous readings from Open-Meteo
  let currentPm25: number | null = openMeteoData?.current?.pm2_5 ?? null;
  let currentPm10: number | null = openMeteoData?.current?.pm10 ?? null;
  const currentNo2: number | null =
    openMeteoData?.current?.nitrogen_dioxide ?? null;
  const currentO3: number | null = openMeteoData?.current?.ozone ?? null;
  const currentCo: number | null =
    openMeteoData?.current?.carbon_monoxide ?? null;
  const currentSo2: number | null =
    openMeteoData?.current?.sulphur_dioxide ?? null;

  let source = "Open-Meteo CAMS Air Quality Model";
  let stationName = `${location.name} Grid Telemetry`;
  let isFallback = true;
  let stationCoords: { lat: number; lon: number } | undefined = undefined;
  let stationDistanceKm: number | undefined = undefined;

  // 4. Check if WAQI ground station is available and fresh (<6 hours old)
  const hasWaqiData =
    waqiData &&
    waqiData.status === "ok" &&
    waqiData.data?.iaqi?.pm25?.v !== undefined;

  if (hasWaqiData && waqiData.data) {
    const waqiTimeSec = waqiData.data.time?.v;
    const isFresh =
      !waqiTimeSec || Math.abs(Date.now() / 1000 - waqiTimeSec) < 6 * 3600;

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

      if (
        waqiData.data.city?.geo &&
        Array.isArray(waqiData.data.city.geo) &&
        waqiData.data.city.geo.length >= 2
      ) {
        const [sLat, sLon] = waqiData.data.city.geo;
        if (
          typeof sLat === "number" &&
          typeof sLon === "number" &&
          isFinite(sLat) &&
          isFinite(sLon)
        ) {
          stationCoords = { lat: sLat, lon: sLon };
          stationDistanceKm = calculateHaversineDistanceKm(
            lat,
            lon,
            sLat,
            sLon
          );
        }
      }
    }
  }

  // Determine observation timestamp (never fallback to new Date())
  let stationObservedAt: string | null = null;
  if (!isFallback && waqiData?.data?.time) {
    if (
      typeof waqiData.data.time.iso === "string" &&
      waqiData.data.time.iso.trim()
    ) {
      stationObservedAt = waqiData.data.time.iso.trim();
    } else if (
      typeof waqiData.data.time.v === "number" &&
      waqiData.data.time.v > 0
    ) {
      stationObservedAt = new Date(waqiData.data.time.v * 1000).toISOString();
    }
  } else if (openMeteoData?.current?.time) {
    stationObservedAt = openMeteoData.current.time;
  }

  // Detect stale data (>2 hours old)
  let isDataDelayed = false;
  if (stationObservedAt) {
    const parsedObserved = Date.parse(stationObservedAt);
    if (!isNaN(parsedObserved)) {
      const ageMs = Date.now() - parsedObserved;
      isDataDelayed = ageMs > 2 * 3600 * 1000;
    }
  }

  // Source attribution per pollutant
  const pollutantSources: Partial<
    Record<keyof PollutantReadings, PollutantSourceType>
  > = {
    pm25: !isFallback ? "ground_station" : "cams_model",
    pm10:
      !isFallback && waqiData?.data?.iaqi?.pm10?.v !== undefined
        ? "ground_station"
        : "cams_model",
    no2: "cams_model",
    o3: "cams_model",
    co: "cams_model",
    so2: "cams_model",
  };

  // 5. Construct instantaneous readings and compute 1-hour spike NAQI
  const instantaneousPollutants: PollutantReadings = {
    pm25: currentPm25,
    pm10: currentPm10,
    no2: currentNo2,
    o3: currentO3,
    co: currentCo,
    so2: currentSo2,
  };

  const instantaneousNaqiResult = calculateNaqi(instantaneousPollutants);

  // 6. Build 24-hour rolling CPCB averages & future hourly forecast points
  let finalNaqi = instantaneousNaqiResult.naqi;
  let finalCategory = instantaneousNaqiResult.category;
  let finalDominant = instantaneousNaqiResult.dominantPollutant || "pm25";
  let averagingBasis: AveragingBasis = "1h_instantaneous";

  const hourlyForecast: HourlyAirPoint[] = [];

  if (openMeteoData?.hourly?.time && Array.isArray(openMeteoData.hourly.time)) {
    const times = openMeteoData.hourly.time;
    const pm25Arr = openMeteoData.hourly.pm2_5 || [];
    const pm10Arr = openMeteoData.hourly.pm10 || [];
    const no2Arr = openMeteoData.hourly.nitrogen_dioxide || [];
    const o3Arr = openMeteoData.hourly.ozone || [];
    const coArr = openMeteoData.hourly.carbon_monoxide || [];
    const so2Arr = openMeteoData.hourly.sulphur_dioxide || [];

    // Find current hour index
    let currentIndex = -1;
    if (openMeteoData.current?.time) {
      currentIndex = times.indexOf(openMeteoData.current.time);
    }
    if (currentIndex === -1 && times.length > 0) {
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hour12: false,
      }).formatToParts(now);
      const getPart = (type: string) => parts.find((p) => p.type === type)?.value || "";
      const istHourPrefix = `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}`;
      currentIndex = times.findIndex((t) => t.startsWith(istHourPrefix));
      if (currentIndex === -1) {
        currentIndex = times.length > 24 ? 24 : 0;
      }
    }

    if (currentIndex >= 0) {
      // 24-hour rolling window for PM2.5, PM10, NO2, SO2
      const start24 = Math.max(0, currentIndex - 23);
      const end24 = currentIndex + 1;
      // 8-hour rolling window for CO, O3
      const start8 = Math.max(0, currentIndex - 7);
      const end8 = currentIndex + 1;

      const rollingPm25 =
        computeSliceMean(pm25Arr, start24, end24, currentPm25) ?? currentPm25;
      const rollingPm10 =
        computeSliceMean(pm10Arr, start24, end24, currentPm10) ?? currentPm10;
      const rollingNo2 =
        computeSliceMean(no2Arr, start24, end24) ?? currentNo2;
      const rollingSo2 =
        computeSliceMean(so2Arr, start24, end24) ?? currentSo2;
      const rollingCo = computeSliceMean(coArr, start8, end8) ?? currentCo;
      const rollingO3 = computeSliceMean(o3Arr, start8, end8) ?? currentO3;

      const rollingPollutants: PollutantReadings = {
        pm25: rollingPm25,
        pm10: rollingPm10,
        no2: rollingNo2,
        o3: rollingO3,
        co: rollingCo,
        so2: rollingSo2,
      };

      const rollingNaqiResult = calculateNaqi(rollingPollutants);
      if (rollingNaqiResult.naqi > 0) {
        finalNaqi = rollingNaqiResult.naqi;
        finalCategory = rollingNaqiResult.category;
        finalDominant = rollingNaqiResult.dominantPollutant || "pm25";
        averagingBasis = "24h_rolling_cpcb";
      }

      // Slice hourly forecast starting strictly from current hour forward
      const forecastStart = Math.max(0, currentIndex);
      for (let i = forecastStart; i < times.length; i++) {
        const timeIso = times[i];
        const hPm25 = pm25Arr[i] ?? null;
        const hPm10 = pm10Arr[i] ?? null;

        const hourlyReadings: PollutantReadings = {
          pm25: hPm25,
          pm10: hPm10,
          no2: no2Arr[i] ?? null,
          o3: o3Arr[i] ?? null,
          co: coArr[i] ?? null,
          so2: so2Arr[i] ?? null,
        };

        const hNaqi = calculateNaqi(hourlyReadings);

        hourlyForecast.push({
          timeIso,
          pm25: hPm25,
          pm10: hPm10,
          estimatedNaqi: hNaqi.naqi,
          category: hNaqi.category,
        });
      }
    }
  }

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
