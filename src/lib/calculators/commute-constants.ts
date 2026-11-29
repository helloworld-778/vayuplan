/**
 * Indian urban commute microenvironment constants, emission factors, and
 * human-readable advisory helpers.
 */

import { CommuteMode, MaskType } from "@/types/air-quality";

/** Microenvironment PM2.5 exposure multiplier relative to ambient background. */
export const MICROENVIRONMENT_FACTORS: Record<CommuteMode, number> = {
  two_wheeler: 1.35,
  bicycle_walk: 1.15,
  petrol_car: 0.65,
  carpool: 0.65,
  metro_transit: 0.5,
  work_from_home: 0,
};

/** Minute ventilation / lung breathing rate (`m³/hr`) by mode. */
export const VENTILATION_RATES: Record<CommuteMode, number> = {
  petrol_car: 0.65,
  carpool: 0.65,
  two_wheeler: 0.65,
  metro_transit: 0.85,
  bicycle_walk: 1.8,
  work_from_home: 0,
};

/** Average urban commuting speeds (`km/h`) in Indian metropolitan traffic. */
export const AVERAGE_SPEEDS_KMH: Record<CommuteMode, number> = {
  petrol_car: 22,
  carpool: 22,
  two_wheeler: 26,
  metro_transit: 32,
  bicycle_walk: 10,
  work_from_home: 0,
};

/** Fit-adjusted mask penetration fraction (`1 - filtrationEfficiency`). */
export const MASK_PENETRATION_FACTORS: Record<MaskType, number> = {
  none: 1.0,
  cloth: 0.75,
  surgical: 0.45,
  n95: 0.1,
};

/** Passenger-km tailpipe/lifecycle emissions calibrated against Indian BS-VI fleet averages. */
export const EMISSIONS_PER_KM: Record<CommuteMode, { co2Grams: number; pm25Grams: number }> = {
  petrol_car: { co2Grams: 140, pm25Grams: 0.045 },
  two_wheeler: { co2Grams: 55, pm25Grams: 0.03 },
  carpool: { co2Grams: 47, pm25Grams: 0.015 },
  metro_transit: { co2Grams: 28, pm25Grams: 0.005 },
  bicycle_walk: { co2Grams: 0, pm25Grams: 0 },
  work_from_home: { co2Grams: 0, pm25Grams: 0 },
};

/** Evaluation output for a single urban transit mode. */
export interface ModeEvaluation {
  mode: CommuteMode;
  label: string;
  roundTripKm: number;
  durationHours: number;
  roundTripMinutes: number;
  inhaledPm25Ug: number;
  dailyCo2Grams: number;
  dailyPm25EmittedGrams: number;
  deltaInhaledPm25Percent: number;
  monthlyCo2SavedKg: number;
  monthlyPm25SavedGrams: number;
  healthAdvisory: string;
  isViableAlternative: boolean;
}

/** Respirator upgrade savings quantification from user's current mask to N95. */
export interface MaskUpgradeImpact {
  currentMask: MaskType;
  upgradedMask: "n95";
  currentInhaledUg: number;
  upgradedInhaledUg: number;
  savedInhaledUg: number;
  percentSaved: number;
  explanation: string;
}

/** Full comparative analysis across all 6 Indian commute modes. */
export interface CommuteAnalysis {
  roundTripKm: number;
  currentMode: CommuteMode;
  outdoorPm25: number;
  outdoorNaqi: number;
  modes: ModeEvaluation[];
  recommendedAlternative: ModeEvaluation | null;
  maskUpgradeImpact: MaskUpgradeImpact;
}

/** Maps a `CommuteMode` enum key to its user-facing display label. */
export function getCommuteModeLabel(mode: CommuteMode): string {
  switch (mode) {
    case "petrol_car":
      return "Solo Petrol Car";
    case "two_wheeler":
      return "Motorcycle / Scooter";
    case "carpool":
      return "Carpool / Shared Cab";
    case "metro_transit":
      return "Metro / Rail Transit";
    case "bicycle_walk":
      return "Walking / Cycling";
    case "work_from_home":
      return "Work From Home (Remote)";
  }
}

/** Returns contextual cardiopulmonary guidance for a transit mode and outdoor NAQI. */
export function getHealthAdvisory(
  mode: CommuteMode,
  outdoorNaqi: number,
  maskType: MaskType
): string {
  if (mode === "work_from_home") {
    return "Optimal choice: zero commute inhalation and zero transit emissions.";
  }

  if (mode === "bicycle_walk") {
    if (outdoorNaqi > 200) {
      return "CRITICAL ADVISORY: Avoid active transit (walking/cycling) when NAQI > 200. Heavy exertion elevates breathing rate to 1.8 m³/hr, dramatically increasing deep lung PM2.5 deposition.";
    }
    if (outdoorNaqi > 100) {
      return "Moderate risk: active exertion increases inhaled dose. Use an N95 mask or choose metro transit.";
    }
    return "Healthy choice: zero emissions and safe ambient air quality for active transit.";
  }

  if (mode === "two_wheeler") {
    if (outdoorNaqi > 200 && maskType !== "n95") {
      return "HIGH RISK: Two-wheelers directly inhale concentrated vehicle exhaust plumes (1.35x microenvironment factor). An N95 respirator is essential.";
    }
    if (outdoorNaqi > 100) {
      return "Elevated road-level pollution. Ensure your helmet visor is down and an N95 mask is worn.";
    }
    return "Standard exposure. Routine commute.";
  }

  if (mode === "metro_transit") {
    return "Lowest inhaled dose among vehicular modes (0.50x factor) with air-conditioned filtration and minimal carbon footprint.";
  }

  if (mode === "carpool" || mode === "petrol_car") {
    return "Cabin air filters offer partial shielding (0.65x factor). Keep AC in recirculation mode to prevent outside exhaust intake.";
  }

  return "Standard commute.";
}
