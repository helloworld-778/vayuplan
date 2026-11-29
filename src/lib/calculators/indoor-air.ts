/**
 * Indoor Air Quality Infiltration & Action Lab.
 *
 * Models residential indoor PM2.5 mass balance across window envelope infiltration,
 * internal combustion loads, and HEPA filtration efficiency.
 */

import { HouseholdProfile, WindowsState } from "@/types/air-quality";
import { calculatePollutantSubIndex, getNaqiCategory } from "@/lib/aqi/naqi";
import {
  BASELINE_INDOOR_SOURCE_UG_M3,
  INCENSE_SOLID_FUEL_PENALTY_UG_M3,
  INFILTRATION_FACTORS,
  IndoorAirAnalysis,
  IndoorIntervention,
  PURIFIER_REDUCTION_FACTORS,
  VentilationDirective,
  getVentilationDirective,
} from "@/lib/calculators/indoor-constants";

export type { IndoorAirAnalysis, IndoorIntervention, VentilationDirective };
export {
  BASELINE_INDOOR_SOURCE_UG_M3,
  INCENSE_SOLID_FUEL_PENALTY_UG_M3,
  INFILTRATION_FACTORS,
  PURIFIER_REDUCTION_FACTORS,
  getVentilationDirective,
};

const ESTIMATE_UNCERTAINTY_RATIO = 0.25;

/**
 * Computes steady-state indoor PM2.5 (`µg/m³`), rounded to the nearest integer:
 * `Raw Indoor = (Outdoor PM2.5 * Infiltration Factor) + Indoor Sources`
 * `Final Indoor = Raw Indoor * (1 - Purifier Reduction Factor)`
 */
export function calculateIndoorPm25(
  outdoorPm25: number,
  windowsState: WindowsState,
  usesIncenseOrSolidFuel: boolean,
  hasAirPurifier: boolean
): number {
  const safeOutdoor = Math.max(0, outdoorPm25);
  const infiltration = INFILTRATION_FACTORS[windowsState] ?? 0.6;
  const indoorSources =
    BASELINE_INDOOR_SOURCE_UG_M3 + (usesIncenseOrSolidFuel ? INCENSE_SOLID_FUEL_PENALTY_UG_M3 : 0);

  const rawIndoor = safeOutdoor * infiltration + indoorSources;
  const purifierFactor = hasAirPurifier ? (PURIFIER_REDUCTION_FACTORS[windowsState] ?? 0.35) : 0;

  return Math.round(rawIndoor * (1 - purifierFactor));
}

function buildInterventionEntry(
  id: string,
  title: string,
  currentIndoorPm25: number,
  projectedIndoorPm25: number,
  explanation: string
): IndoorIntervention {
  const saved = Number((currentIndoorPm25 - projectedIndoorPm25).toFixed(1));
  const percent =
    currentIndoorPm25 > 0 ? Number(((saved / currentIndoorPm25) * 100).toFixed(1)) : 0;

  return {
    id,
    title,
    projectedIndoorPm25,
    pm25SavedUgM3: Math.max(0, saved),
    percentReduction: Math.max(0, percent),
    explanation,
  };
}

/**
 * Evaluates indoor particulate concentrations and generates quantified household interventions.
 */
export function analyzeIndoorAir(
  profile: HouseholdProfile,
  outdoorPm25: number,
  outdoorNaqi: number
): IndoorAirAnalysis {
  const currentIndoorPm25 = calculateIndoorPm25(
    outdoorPm25,
    profile.windowsState,
    profile.usesIncenseOrSolidFuel,
    profile.hasAirPurifier
  );

  const indoorSubIndex = calculatePollutantSubIndex("pm25", currentIndoorPm25) ?? 0;
  const estimatedIndoorCategory = getNaqiCategory(indoorSubIndex);
  const { directive, advisory } = getVentilationDirective(outdoorNaqi);
  const interventions: IndoorIntervention[] = [];

  if (profile.windowsState !== "sealed") {
    const projected = calculateIndoorPm25(
      outdoorPm25,
      "sealed",
      profile.usesIncenseOrSolidFuel,
      profile.hasAirPurifier
    );
    interventions.push(
      buildInterventionEntry(
        "seal_windows",
        "Seal Windows & Balcony Doors",
        currentIndoorPm25,
        projected,
        `Changing window state from '${profile.windowsState}' to 'sealed' lowers outdoor envelope infiltration from ${Math.round(
          INFILTRATION_FACTORS[profile.windowsState] * 100
        )}% to 35%.`
      )
    );
  }

  if (profile.usesIncenseOrSolidFuel) {
    const projected = calculateIndoorPm25(
      outdoorPm25,
      profile.windowsState,
      false,
      profile.hasAirPurifier
    );
    interventions.push(
      buildInterventionEntry(
        "eliminate_incense",
        "Stop Incense, Dhoop & Mosquito Coils",
        currentIndoorPm25,
        projected,
        "Burning incense or mosquito coils adds ~45 µg/m³ of hazardous PM2.5, volatile organic compounds, and polycyclic aromatic hydrocarbons directly inside."
      )
    );
  }

  if (!profile.hasAirPurifier) {
    const projected = calculateIndoorPm25(
      outdoorPm25,
      "sealed",
      profile.usesIncenseOrSolidFuel,
      true
    );
    interventions.push(
      buildInterventionEntry(
        "add_purifier",
        "Deploy HEPA Air Purifier (in sealed room)",
        currentIndoorPm25,
        projected,
        "A true HEPA air purifier in a sealed room reduces indoor airborne particulate concentration by 65%."
      )
    );
  } else if (profile.windowsState !== "sealed") {
    const projected = calculateIndoorPm25(
      outdoorPm25,
      "sealed",
      profile.usesIncenseOrSolidFuel,
      true
    );
    interventions.push(
      buildInterventionEntry(
        "optimize_purifier",
        "Seal Windows While Running Air Purifier",
        currentIndoorPm25,
        projected,
        `Currently running an air purifier with '${profile.windowsState}' windows yields only ${Math.round(
          PURIFIER_REDUCTION_FACTORS[profile.windowsState] * 100
        )}% cleaning efficiency. Sealing windows boosts efficiency to 65%.`
      )
    );
  }

  const isAlreadyOptimal =
    profile.windowsState === "sealed" && profile.hasAirPurifier && !profile.usesIncenseOrSolidFuel;

  if (!isAlreadyOptimal) {
    const optimalProjected = calculateIndoorPm25(outdoorPm25, "sealed", false, true);
    interventions.push(
      buildInterventionEntry(
        "clean_air_sanctuary",
        "Maximum Protection (Sanctuary Mode)",
        currentIndoorPm25,
        optimalProjected,
        "Combine sealed windows, no indoor combustion, and continuous HEPA filtration for minimum particulate exposure."
      )
    );
  }

  return {
    outdoorPm25,
    outdoorNaqi,
    estimatedIndoorPm25: currentIndoorPm25,
    estimatedIndoorNaqi: indoorSubIndex,
    estimatedIndoorCategory,
    ventilationDirective: directive,
    ventilationAdvisory: advisory,
    interventions,
    estimatedRangeUgM3: {
      low: Math.round(currentIndoorPm25 * (1 - ESTIMATE_UNCERTAINTY_RATIO)),
      high: Math.round(currentIndoorPm25 * (1 + ESTIMATE_UNCERTAINTY_RATIO)),
    },
  };
}
