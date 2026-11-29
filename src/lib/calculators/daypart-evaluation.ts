/**
 * Daypart segmentation, ISO wall-clock hour extraction, and persona-calibrated
 * respiratory safety classifications for hourly forecasts.
 */

import { HourlyAirPoint, HouseholdProfile, NaqiCategory } from "@/types/air-quality";
import { getNaqiCategory } from "@/lib/aqi/naqi";

export type DaypartName = "morning" | "afternoon" | "evening" | "night";

export type SafetyStatus = "safe" | "caution" | "avoid_outdoors";

/** Aggregated air-quality posture across one diurnal daypart window. */
export interface DaypartSummary {
  daypart: DaypartName;
  label: string;
  hoursRange: string;
  avgPm25: number | null;
  maxNaqi: number;
  dominantCategory: NaqiCategory;
  safetyStatus: SafetyStatus;
  advisory: string;
  pointCount: number;
}

/** Metrics summarizing a continuous 2-hour rolling forecast window. */
export interface RollingWindow {
  startTimeIso: string;
  endTimeIso: string;
  startHour: number;
  endHour: number;
  avgPm25: number;
  avgNaqi: number;
  category: NaqiCategory;
}

/** Complete diurnal optimization analysis output. */
export interface ExposureWindowsAnalysis {
  dayparts: Record<DaypartName, DaypartSummary>;
  bestOutdoorWindow: RollingWindow | null;
  worstSmogWindow: RollingWindow | null;
  pm25ReductionPercent: number;
  bestVentilationWindow: RollingWindow | null;
  ventilationReason: string;
  forecastCount: number;
}

/**
 * Parses the wall-clock hour (0–23) from an ISO time string such as
 * `"2026-11-20T08:00:00+05:30"` or `"2026-11-20T14:00:00Z"`.
 */
export function parseHourFromIso(timeIso: string): number {
  const match = timeIso.match(/T(\d{2}):/);
  if (match) {
    return parseInt(match[1], 10);
  }
  const date = new Date(timeIso);
  return isNaN(date.getTime()) ? 0 : date.getHours();
}

/**
 * Classifies an hour (0–23) into its corresponding diurnal daypart (`morning`,
 * `afternoon`, `evening`, or `night`).
 */
export function getDaypartForHour(hour: number): DaypartName {
  if (hour >= 6 && hour <= 11) return "morning";
  if (hour >= 12 && hour <= 16) return "afternoon";
  if (hour >= 17 && hour <= 21) return "evening";
  return "night";
}

function evaluateSafetyStatus(
  maxNaqi: number,
  profile?: Partial<HouseholdProfile> | null
): { status: SafetyStatus; advisory: string } {
  const isSensitive =
    profile?.persona === "family_with_kids" ||
    profile?.persona === "senior_citizen" ||
    profile?.hasRespiratorySensitivity === true;

  if (isSensitive) {
    if (maxNaqi <= 50) {
      return {
        status: "safe",
        advisory: "Air quality is Good. Safe for outdoor activities and children/seniors.",
      };
    }
    if (maxNaqi <= 150) {
      return {
        status: "caution",
        advisory:
          "Moderate air quality. Sensitive individuals and children should reduce prolonged or heavy outdoor exertion.",
      };
    }
    return {
      status: "avoid_outdoors",
      advisory:
        "High pollution (NAQI > 150). High risk for children, seniors, and respiratory patients. Avoid outdoor exposure.",
    };
  }

  if (profile?.persona === "student_athlete") {
    if (maxNaqi <= 100) {
      return {
        status: "safe",
        advisory: "Safe for outdoor endurance training and athletic drills.",
      };
    }
    if (maxNaqi <= 200) {
      return {
        status: "caution",
        advisory:
          "Caution for athletes: elevated ventilation rate (>1.8 m³/hr) increases deep lung particle deposition. Shift high-intensity cardio indoors.",
      };
    }
    return {
      status: "avoid_outdoors",
      advisory:
        "Unhealthy air (NAQI > 200). Heavy outdoor cardio strongly discouraged. Move all training indoors.",
    };
  }

  if (maxNaqi <= 100) {
    return {
      status: "safe",
      advisory: "Air quality is Good to Satisfactory. Normal outdoor activities permitted.",
    };
  }
  if (maxNaqi <= 200) {
    return {
      status: "caution",
      advisory:
        "Moderate pollution. Consider wearing an N95 mask during prolonged outdoor exposure or heavy traffic.",
    };
  }
  return {
    status: "avoid_outdoors",
    advisory:
      "Unhealthy air (NAQI > 200). Minimize outdoor time, avoid strenuous exertion, and wear an N95 mask outside.",
  };
}

/** Summarizes pollutant average, peak NAQI, and persona advisory for one daypart slice. */
export function summarizeDaypart(
  daypart: DaypartName,
  label: string,
  hoursRange: string,
  points: HourlyAirPoint[],
  profile?: Partial<HouseholdProfile> | null
): DaypartSummary {
  if (points.length === 0) {
    return {
      daypart,
      label,
      hoursRange,
      avgPm25: null,
      maxNaqi: 0,
      dominantCategory: "Good",
      safetyStatus: "safe",
      advisory: "No points recorded in this daypart.",
      pointCount: 0,
    };
  }

  const validPm25s = points
    .map((p) => p.pm25)
    .filter((v): v is number => v !== null && v !== undefined);

  const avgPm25 =
    validPm25s.length > 0
      ? Number((validPm25s.reduce((a, b) => a + b, 0) / validPm25s.length).toFixed(1))
      : null;

  const maxNaqi = Math.max(...points.map((p) => p.estimatedNaqi));
  const dominantCategory = getNaqiCategory(maxNaqi);
  const { status, advisory } = evaluateSafetyStatus(maxNaqi, profile);

  return {
    daypart,
    label,
    hoursRange,
    avgPm25,
    maxNaqi,
    dominantCategory,
    safetyStatus: status,
    advisory,
    pointCount: points.length,
  };
}

/** Returns neutral placeholder daypart records when hourly forecast history is empty. */
export function buildEmptyDayparts(): Record<DaypartName, DaypartSummary> {
  return {
    morning: summarizeDaypart("morning", "Morning", "06:00 – 11:59", [], null),
    afternoon: summarizeDaypart("afternoon", "Afternoon", "12:00 – 16:59", [], null),
    evening: summarizeDaypart("evening", "Evening", "17:00 – 21:59", [], null),
    night: summarizeDaypart("night", "Night", "22:00 – 05:59", [], null),
  };
}
