/**
 * Commute Mode Exposure & Emissions Optimizer.
 *
 * Evaluates Indian urban transit options against inhaled particulate dose (`µg`),
 * tailpipe/lifecycle carbon emissions, and respiratory safety guardrails.
 */

import { CommuteMode, HouseholdProfile } from "@/types/air-quality";
import {
  AVERAGE_SPEEDS_KMH,
  CommuteAnalysis,
  EMISSIONS_PER_KM,
  MASK_PENETRATION_FACTORS,
  MICROENVIRONMENT_FACTORS,
  MaskUpgradeImpact,
  ModeEvaluation,
  VENTILATION_RATES,
  getCommuteModeLabel,
  getHealthAdvisory,
} from "@/lib/calculators/commute-constants";

export type { CommuteAnalysis, MaskUpgradeImpact, ModeEvaluation };
export {
  AVERAGE_SPEEDS_KMH,
  EMISSIONS_PER_KM,
  MASK_PENETRATION_FACTORS,
  MICROENVIRONMENT_FACTORS,
  VENTILATION_RATES,
  getCommuteModeLabel,
};

const METRO_STATION_ACCESS_OVERHEAD_HR = 0.25;
const WORK_DAYS_PER_MONTH = 22;
const HIGH_SMOG_NAQI_THRESHOLD = 200;

const ALL_COMMUTE_MODES: CommuteMode[] = [
  "petrol_car",
  "two_wheeler",
  "metro_transit",
  "carpool",
  "bicycle_walk",
  "work_from_home",
];

/** Estimates round-trip duration in hours including station access overhead for Metro transit. */
export function calculateCommuteDurationHours(mode: CommuteMode, roundTripKm: number): number {
  if (roundTripKm <= 0 || mode === "work_from_home") {
    return 0;
  }
  if (mode === "metro_transit") {
    return roundTripKm / AVERAGE_SPEEDS_KMH.metro_transit + METRO_STATION_ACCESS_OVERHEAD_HR;
  }
  const speed = AVERAGE_SPEEDS_KMH[mode];
  return speed > 0 ? roundTripKm / speed : 0;
}

/**
 * Evaluates all 6 Indian commute options against inhaled PM2.5 mass and CO₂ delta,
 * selecting a safe recommended alternative and quantifying N95 upgrade benefit.
 */
export function analyzeCommuteImpact(
  profile: HouseholdProfile,
  outdoorPm25: number,
  outdoorNaqi: number
): CommuteAnalysis {
  const roundTripKm = Math.max(0, profile.commuteDistanceKm) * 2;
  const currentMaskPenetration = MASK_PENETRATION_FACTORS[profile.maskType] ?? 1.0;

  const currentDuration = calculateCommuteDurationHours(profile.currentCommuteMode, roundTripKm);
  const currentMicroEnv = MICROENVIRONMENT_FACTORS[profile.currentCommuteMode];
  const currentVentRate = VENTILATION_RATES[profile.currentCommuteMode];
  const currentInhaled =
    outdoorPm25 * currentMicroEnv * currentMaskPenetration * currentVentRate * currentDuration;
  const currentDailyCo2 = roundTripKm * EMISSIONS_PER_KM[profile.currentCommuteMode].co2Grams;
  const currentDailyPm25 = roundTripKm * EMISSIONS_PER_KM[profile.currentCommuteMode].pm25Grams;

  const modes: ModeEvaluation[] = ALL_COMMUTE_MODES.map((mode) => {
    const durationHours = calculateCommuteDurationHours(mode, roundTripKm);
    const roundTripMinutes = Math.round(durationHours * 60);
    const microEnv = MICROENVIRONMENT_FACTORS[mode];
    const ventRate = VENTILATION_RATES[mode];

    const inhaledPm25Ug = Number(
      (outdoorPm25 * microEnv * currentMaskPenetration * ventRate * durationHours).toFixed(2)
    );

    const emissions = EMISSIONS_PER_KM[mode];
    const dailyCo2Grams = Number((roundTripKm * emissions.co2Grams).toFixed(1));
    const dailyPm25EmittedGrams = Number((roundTripKm * emissions.pm25Grams).toFixed(3));

    let deltaInhaledPm25Percent = 0;
    if (currentInhaled > 0) {
      deltaInhaledPm25Percent = Number(
        (((inhaledPm25Ug - currentInhaled) / currentInhaled) * 100).toFixed(1)
      );
    } else if (inhaledPm25Ug > 0) {
      deltaInhaledPm25Percent = 100;
    }

    const monthlyCo2SavedKg = Number(
      (((currentDailyCo2 - dailyCo2Grams) * WORK_DAYS_PER_MONTH) / 1000).toFixed(2)
    );
    const monthlyPm25SavedGrams = Number(
      ((currentDailyPm25 - dailyPm25EmittedGrams) * WORK_DAYS_PER_MONTH).toFixed(2)
    );

    const isViableAlternative =
      mode !== profile.currentCommuteMode &&
      !(mode === "bicycle_walk" && outdoorNaqi > HIGH_SMOG_NAQI_THRESHOLD);

    return {
      mode,
      label: getCommuteModeLabel(mode),
      roundTripKm,
      durationHours: Number(durationHours.toFixed(2)),
      roundTripMinutes,
      inhaledPm25Ug,
      dailyCo2Grams,
      dailyPm25EmittedGrams,
      deltaInhaledPm25Percent,
      monthlyCo2SavedKg,
      monthlyPm25SavedGrams,
      healthAdvisory: getHealthAdvisory(mode, outdoorNaqi, profile.maskType),
      isViableAlternative,
    };
  });

  let recommendedAlternative: ModeEvaluation | null = null;
  if (profile.currentCommuteMode !== "work_from_home") {
    const candidates = modes.filter((m) => m.isViableAlternative);
    const priorityOrder: CommuteMode[] =
      outdoorNaqi > HIGH_SMOG_NAQI_THRESHOLD
        ? ["work_from_home", "metro_transit", "carpool"]
        : ["work_from_home", "metro_transit", "bicycle_walk", "carpool"];

    for (const prefMode of priorityOrder) {
      const match = candidates.find((c) => c.mode === prefMode);
      if (match) {
        recommendedAlternative = match;
        break;
      }
    }
  }

  const n95InhaledUg = Number(
    (
      outdoorPm25 *
      currentMicroEnv *
      MASK_PENETRATION_FACTORS.n95 *
      currentVentRate *
      currentDuration
    ).toFixed(2)
  );
  const currentInhaledUg = Number(currentInhaled.toFixed(2));
  const savedInhaledUg = Number(Math.max(0, currentInhaledUg - n95InhaledUg).toFixed(2));
  const percentSaved =
    currentInhaledUg > 0
      ? Number((((currentInhaledUg - n95InhaledUg) / currentInhaledUg) * 100).toFixed(1))
      : 0;

  return {
    roundTripKm,
    currentMode: profile.currentCommuteMode,
    outdoorPm25,
    outdoorNaqi,
    modes,
    recommendedAlternative,
    maskUpgradeImpact: {
      currentMask: profile.maskType,
      upgradedMask: "n95",
      currentInhaledUg,
      upgradedInhaledUg: n95InhaledUg,
      savedInhaledUg,
      percentSaved,
      explanation:
        profile.maskType === "n95"
          ? "You are already using an N95 respirator. Excellent protection."
          : `Upgrading from ${profile.maskType} to an N95 respirator reduces inhaled particulate dose by ${percentSaved}% (saving ${savedInhaledUg} µg of PM2.5 per round-trip).`,
    },
  };
}
