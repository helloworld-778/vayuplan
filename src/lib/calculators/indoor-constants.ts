/**
 * Residential building envelope infiltration factors, HEPA Clean Air Delivery
 * effectiveness constants, internal emission penalties, and directives.
 */

import { NaqiCategory, WindowsState } from "@/types/air-quality";

/** Building envelope infiltration fraction of ambient outdoor PM2.5. */
export const INFILTRATION_FACTORS: Record<WindowsState, number> = {
  open: 0.85,
  cracked: 0.6,
  sealed: 0.35,
};

/** Air purifier fractional reduction efficiency by window state. */
export const PURIFIER_REDUCTION_FACTORS: Record<WindowsState, number> = {
  sealed: 0.65,
  cracked: 0.35,
  open: 0.1,
};

/** Baseline indoor particulate emission load from domestic activity (`µg/m³`). */
export const BASELINE_INDOOR_SOURCE_UG_M3 = 10;

/** Extra PM2.5 emission load from incense, dhoop, mosquito coils, or solid fuel (`µg/m³`). */
export const INCENSE_SOLID_FUEL_PENALTY_UG_M3 = 45;

export type VentilationDirective = "OPEN_WINDOWS" | "BRIEF_VENTILATION" | "SEAL_WINDOWS";

/** Quantified impact of a household indoor air intervention scenario. */
export interface IndoorIntervention {
  id: string;
  title: string;
  projectedIndoorPm25: number;
  pm25SavedUgM3: number;
  percentReduction: number;
  explanation: string;
}

/** Complete indoor building physics and intervention analysis payload. */
export interface IndoorAirAnalysis {
  outdoorPm25: number;
  outdoorNaqi: number;
  estimatedIndoorPm25: number;
  estimatedIndoorNaqi: number;
  estimatedIndoorCategory: NaqiCategory;
  ventilationDirective: VentilationDirective;
  ventilationAdvisory: string;
  interventions: IndoorIntervention[];
  estimatedRangeUgM3: { low: number; high: number };
}

/**
 * Determines real-time natural ventilation directive based on outdoor NAQI:
 * - `NAQI <= 100`: `OPEN_WINDOWS`
 * - `NAQI 101–150`: `BRIEF_VENTILATION`
 * - `NAQI > 150`: `SEAL_WINDOWS`
 */
export function getVentilationDirective(outdoorNaqi: number): {
  directive: VentilationDirective;
  advisory: string;
} {
  if (outdoorNaqi <= 100) {
    return {
      directive: "OPEN_WINDOWS",
      advisory:
        "Outdoor air is Good to Satisfactory (NAQI ≤ 100). Open windows for cross-ventilation to flush out indoor carbon dioxide and stale air.",
    };
  }
  if (outdoorNaqi <= 150) {
    return {
      directive: "BRIEF_VENTILATION",
      advisory:
        "Moderate pollution (NAQI 101–150). Limit ventilation to 10–15 minute bursts during lowest-smog afternoon hours, then seal windows.",
    };
  }
  return {
    directive: "SEAL_WINDOWS",
    advisory:
      "High ambient pollution (NAQI > 150). Keep all external windows and doors sealed. Do not ventilate naturally.",
  };
}
