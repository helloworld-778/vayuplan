import { z } from "zod";

// ─── Location ────────────────────────────────────────────────────────

export interface LocationQuery {
  name: string;
  state?: string;
  country?: string;
}

export const LocationQuerySchema = z.object({
  name: z.string().min(1),
  state: z.string().optional(),
  country: z.string().optional(),
});

export interface ResolvedLocation {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
}

export const ResolvedLocationSchema = z.object({
  name: z.string().min(1),
  state: z.string().min(1),
  country: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

// ─── Pollutant Readings ──────────────────────────────────────────────

export interface PollutantReadings {
  pm25: number | null; // µg/m³
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  co: number | null;
  so2: number | null;
}

export const PollutantReadingsSchema = z.object({
  pm25: z.number().nullable(),
  pm10: z.number().nullable(),
  no2: z.number().nullable(),
  o3: z.number().nullable(),
  co: z.number().nullable(),
  so2: z.number().nullable(),
});

// ─── NAQI Category & Averaging Basis ────────────────────────────────

export type AveragingBasis = "24h_rolling_cpcb" | "1h_instantaneous";

export const AveragingBasisSchema = z.enum(["24h_rolling_cpcb", "1h_instantaneous"]);

export type PollutantSourceType = "ground_station" | "cams_model";

export const PollutantSourceTypeSchema = z.enum(["ground_station", "cams_model"]);

export type NaqiCategory = "Good" | "Satisfactory" | "Moderate" | "Poor" | "Very Poor" | "Severe";

export const NaqiCategorySchema = z.enum([
  "Good",
  "Satisfactory",
  "Moderate",
  "Poor",
  "Very Poor",
  "Severe",
]);

// ─── Hourly Air Point ────────────────────────────────────────────────

export interface HourlyAirPoint {
  timeIso: string;
  pm25: number | null;
  pm10: number | null;
  estimatedNaqi: number;
  category: NaqiCategory;
}

export const HourlyAirPointSchema = z.object({
  timeIso: z.string().min(1),
  pm25: z.number().nullable(),
  pm10: z.number().nullable(),
  estimatedNaqi: z.number().nonnegative(),
  category: NaqiCategorySchema,
});

// ─── Air Quality Snapshot ────────────────────────────────────────────

export interface AirQualitySnapshot {
  location: ResolvedLocation;
  naqi: number;
  dominantPollutant: string;
  category: NaqiCategory;
  pollutants: PollutantReadings;
  hourlyForecast: HourlyAirPoint[];
  source: string;
  stationName: string;
  fetchedAt: string;
  isFallback: boolean;
  instantaneousNaqi?: number | null;
  averagingBasis?: AveragingBasis;
  stationObservedAt: string | null;
  isDataDelayed: boolean;
  stationCoords?: { lat: number; lon: number };
  stationDistanceKm?: number;
  pollutantSources?: Partial<Record<keyof PollutantReadings, PollutantSourceType>>;
}

export const AirQualitySnapshotSchema = z.object({
  location: ResolvedLocationSchema,
  naqi: z.number().nonnegative(),
  dominantPollutant: z.string().min(1),
  category: NaqiCategorySchema,
  pollutants: PollutantReadingsSchema,
  hourlyForecast: z.array(HourlyAirPointSchema),
  source: z.string().min(1),
  stationName: z.string().min(1),
  fetchedAt: z.string().min(1),
  isFallback: z.boolean(),
  instantaneousNaqi: z.number().nullable().optional(),
  averagingBasis: AveragingBasisSchema.optional(),
  stationObservedAt: z.string().nullable(),
  isDataDelayed: z.boolean(),
  stationCoords: z
    .object({
      lat: z.number(),
      lon: z.number(),
    })
    .optional(),
  stationDistanceKm: z.number().nonnegative().optional(),
  pollutantSources: z
    .object({
      pm25: PollutantSourceTypeSchema,
      pm10: PollutantSourceTypeSchema,
      no2: PollutantSourceTypeSchema,
      o3: PollutantSourceTypeSchema,
      co: PollutantSourceTypeSchema,
      so2: PollutantSourceTypeSchema,
    })
    .partial()
    .optional(),
});

export * from "./assistant";
