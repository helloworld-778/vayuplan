/**
 * Pure CPCB 24-hour / 8-hour rolling averaging and IST hourly forecast slicing
 * helpers consumed by `fetchLiveAirQuality`.
 */

import {
  AveragingBasis,
  HourlyAirPoint,
  NaqiCategory,
  PollutantReadings,
} from "@/types/air-quality";
import { calculateNaqi } from "@/lib/aqi/naqi";

const DATA_DELAY_THRESHOLD_MS = 2 * 3600 * 1000;

/** Open-Meteo Air Quality JSON response subset used by VayuPlan. */
export interface OpenMeteoAqResponse {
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

/** WAQI Geo-Feed JSON response subset used by VayuPlan. */
export interface WaqiResponse {
  status: string;
  data?: {
    city?: { name?: string; geo?: [number, number] };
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
  if (overrideLast !== undefined && overrideLast !== null && slice.length > 0) {
    slice[slice.length - 1] = overrideLast;
  }
  const valid = slice.filter((v): v is number => typeof v === "number" && isFinite(v));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return Number((sum / valid.length).toFixed(1));
}

function findCurrentIstHourIndex(times: string[], currentTime?: string): number {
  if (currentTime) {
    const exactIdx = times.indexOf(currentTime);
    if (exactIdx !== -1) return exactIdx;
  }
  if (times.length === 0) return -1;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const istHourPrefix = `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}`;
  const istIdx = times.findIndex((t) => t.startsWith(istHourPrefix));
  if (istIdx !== -1) return istIdx;
  return times.length > 24 ? 24 : 0;
}

/** Computed rolling NAQI summary paired with forward IST hourly forecast points. */
export interface RollingAndForecastResult {
  finalNaqi: number;
  finalCategory: NaqiCategory;
  finalDominant: string;
  averagingBasis: AveragingBasis;
  hourlyForecast: HourlyAirPoint[];
}

/**
 * Computes CPCB-standard 24h (PM2.5/PM10/NO2/SO2) & 8h (CO/O3) rolling averages
 * and slices hourly forecasts forward from the current `Asia/Kolkata` hour.
 */
export function computeRollingSummaryAndForecast(
  openMeteoData: OpenMeteoAqResponse | null,
  currentPollutants: PollutantReadings,
  fallbackNaqi: { naqi: number; category: NaqiCategory; dominantPollutant: string | null }
): RollingAndForecastResult {
  let finalNaqi = fallbackNaqi.naqi;
  let finalCategory = fallbackNaqi.category;
  let finalDominant = fallbackNaqi.dominantPollutant || "pm25";
  let averagingBasis: AveragingBasis = "1h_instantaneous";
  const hourlyForecast: HourlyAirPoint[] = [];

  if (!openMeteoData?.hourly?.time || !Array.isArray(openMeteoData.hourly.time)) {
    return { finalNaqi, finalCategory, finalDominant, averagingBasis, hourlyForecast };
  }

  const times = openMeteoData.hourly.time;
  const pm25Arr = openMeteoData.hourly.pm2_5 || [];
  const pm10Arr = openMeteoData.hourly.pm10 || [];
  const no2Arr = openMeteoData.hourly.nitrogen_dioxide || [];
  const o3Arr = openMeteoData.hourly.ozone || [];
  const coArr = openMeteoData.hourly.carbon_monoxide || [];
  const so2Arr = openMeteoData.hourly.sulphur_dioxide || [];

  const currentIndex = findCurrentIstHourIndex(times, openMeteoData.current?.time);
  if (currentIndex < 0) {
    return { finalNaqi, finalCategory, finalDominant, averagingBasis, hourlyForecast };
  }

  const start24 = Math.max(0, currentIndex - 23);
  const end24 = currentIndex + 1;
  const start8 = Math.max(0, currentIndex - 7);
  const end8 = currentIndex + 1;

  const rollingPollutants: PollutantReadings = {
    pm25:
      computeSliceMean(pm25Arr, start24, end24, currentPollutants.pm25) ?? currentPollutants.pm25,
    pm10:
      computeSliceMean(pm10Arr, start24, end24, currentPollutants.pm10) ?? currentPollutants.pm10,
    no2: computeSliceMean(no2Arr, start24, end24) ?? currentPollutants.no2,
    o3: computeSliceMean(o3Arr, start8, end8) ?? currentPollutants.o3,
    co: computeSliceMean(coArr, start8, end8) ?? currentPollutants.co,
    so2: computeSliceMean(so2Arr, start24, end24) ?? currentPollutants.so2,
  };

  const rollingNaqiResult = calculateNaqi(rollingPollutants);
  if (rollingNaqiResult.naqi > 0) {
    finalNaqi = rollingNaqiResult.naqi;
    finalCategory = rollingNaqiResult.category;
    finalDominant = rollingNaqiResult.dominantPollutant || "pm25";
    averagingBasis = "24h_rolling_cpcb";
  }

  for (let i = Math.max(0, currentIndex); i < times.length; i++) {
    const hNaqi = calculateNaqi({
      pm25: pm25Arr[i] ?? null,
      pm10: pm10Arr[i] ?? null,
      no2: no2Arr[i] ?? null,
      o3: o3Arr[i] ?? null,
      co: coArr[i] ?? null,
      so2: so2Arr[i] ?? null,
    });

    hourlyForecast.push({
      timeIso: times[i],
      pm25: pm25Arr[i] ?? null,
      pm10: pm10Arr[i] ?? null,
      estimatedNaqi: hNaqi.naqi,
      category: hNaqi.category,
    });
  }

  return { finalNaqi, finalCategory, finalDominant, averagingBasis, hourlyForecast };
}

/** Resolves the station observation ISO timestamp and checks whether telemetry is >2h stale. */
export function resolveObservationFreshness(
  isFallback: boolean,
  waqiData: WaqiResponse | null,
  openMeteoData: OpenMeteoAqResponse | null
): { stationObservedAt: string | null; isDataDelayed: boolean } {
  let stationObservedAt: string | null = null;
  if (!isFallback && waqiData?.data?.time) {
    if (typeof waqiData.data.time.iso === "string" && waqiData.data.time.iso.trim()) {
      stationObservedAt = waqiData.data.time.iso.trim();
    } else if (typeof waqiData.data.time.v === "number" && waqiData.data.time.v > 0) {
      stationObservedAt = new Date(waqiData.data.time.v * 1000).toISOString();
    }
  } else if (openMeteoData?.current?.time) {
    stationObservedAt = openMeteoData.current.time;
  }

  let isDataDelayed = false;
  if (stationObservedAt) {
    const parsedObserved = Date.parse(stationObservedAt);
    if (!isNaN(parsedObserved)) {
      isDataDelayed = Date.now() - parsedObserved > DATA_DELAY_THRESHOLD_MS;
    }
  }

  return { stationObservedAt, isDataDelayed };
}
