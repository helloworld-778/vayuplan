/**
 * Hourly Exposure Window Optimizer.
 *
 * Schedules outdoor activities around cleanest solar boundary-layer windows over a
 * 24–48h hourly forecast and evaluates natural window ventilation safety.
 */

import { HourlyAirPoint, HouseholdProfile } from "@/types/air-quality";
import { getNaqiCategory } from "@/lib/aqi/naqi";
import {
  DaypartName,
  DaypartSummary,
  ExposureWindowsAnalysis,
  RollingWindow,
  SafetyStatus,
  buildEmptyDayparts,
  getDaypartForHour,
  parseHourFromIso,
  summarizeDaypart,
} from "@/lib/calculators/daypart-evaluation";

export type { DaypartName, DaypartSummary, ExposureWindowsAnalysis, RollingWindow, SafetyStatus };
export { getDaypartForHour, parseHourFromIso };

const DAYTIME_WINDOW_START_HOUR = 6;
const DAYTIME_WINDOW_END_HOUR = 20;
const VENTILATION_SAFE_NAQI_MAX = 100;

function formatHour(h: number): string {
  return `${h.toString().padStart(2, "0")}:00`;
}

function buildRollingWindows(forecast: HourlyAirPoint[]): RollingWindow[] {
  const rollingWindows: RollingWindow[] = [];

  for (let i = 0; i < forecast.length - 1; i++) {
    const p1 = forecast[i];
    const p2 = forecast[i + 1];
    const h1 = parseHourFromIso(p1.timeIso);
    const h2 = parseHourFromIso(p2.timeIso);

    const validPm25s: number[] = [];
    if (p1.pm25 !== null && p1.pm25 !== undefined) validPm25s.push(p1.pm25);
    if (p2.pm25 !== null && p2.pm25 !== undefined) validPm25s.push(p2.pm25);

    const avgPm25 =
      validPm25s.length > 0
        ? Number((validPm25s.reduce((a, b) => a + b, 0) / validPm25s.length).toFixed(1))
        : 0;
    const avgNaqi = Math.round((p1.estimatedNaqi + p2.estimatedNaqi) / 2);

    rollingWindows.push({
      startTimeIso: p1.timeIso,
      endTimeIso: p2.timeIso,
      startHour: h1,
      endHour: (h2 + 1) % 24,
      avgPm25,
      avgNaqi,
      category: getNaqiCategory(avgNaqi),
    });
  }

  return rollingWindows;
}

/**
 * Analyzes an hourly air quality forecast to determine optimal outdoor activity
 * windows, worst smog peaks, PM2.5 reduction potential, and natural ventilation timing.
 */
export function optimizeExposureWindows(
  forecast: HourlyAirPoint[],
  profile?: Partial<HouseholdProfile> | null
): ExposureWindowsAnalysis {
  if (!forecast || forecast.length < 2) {
    const emptyDayparts = buildEmptyDayparts();
    (Object.keys(emptyDayparts) as DaypartName[]).forEach((key) => {
      emptyDayparts[key].advisory = "No forecast data available.";
    });
    return {
      dayparts: emptyDayparts,
      bestOutdoorWindow: null,
      worstSmogWindow: null,
      pm25ReductionPercent: 0,
      bestVentilationWindow: null,
      ventilationReason: "Insufficient forecast data to determine ventilation window.",
      forecastCount: forecast ? forecast.length : 0,
    };
  }

  const daypartGroups: Record<DaypartName, HourlyAirPoint[]> = {
    morning: [],
    afternoon: [],
    evening: [],
    night: [],
  };

  for (const point of forecast) {
    daypartGroups[getDaypartForHour(parseHourFromIso(point.timeIso))].push(point);
  }

  const dayparts: Record<DaypartName, DaypartSummary> = {
    morning: summarizeDaypart(
      "morning",
      "Morning",
      "06:00 – 11:59",
      daypartGroups.morning,
      profile
    ),
    afternoon: summarizeDaypart(
      "afternoon",
      "Afternoon",
      "12:00 – 16:59",
      daypartGroups.afternoon,
      profile
    ),
    evening: summarizeDaypart(
      "evening",
      "Evening",
      "17:00 – 21:59",
      daypartGroups.evening,
      profile
    ),
    night: summarizeDaypart("night", "Night", "22:00 – 05:59", daypartGroups.night, profile),
  };

  const rollingWindows = buildRollingWindows(forecast);
  const daytimeWindows = rollingWindows.filter(
    (w) => w.startHour >= DAYTIME_WINDOW_START_HOUR && w.startHour <= DAYTIME_WINDOW_END_HOUR
  );
  const candidateWindows = daytimeWindows.length > 0 ? daytimeWindows : rollingWindows;

  let bestOutdoorWindow: RollingWindow | null = null;
  let worstSmogWindow: RollingWindow | null = null;

  for (const win of candidateWindows) {
    if (!bestOutdoorWindow || win.avgPm25 < bestOutdoorWindow.avgPm25) {
      bestOutdoorWindow = win;
    }
    if (!worstSmogWindow || win.avgPm25 > worstSmogWindow.avgPm25) {
      worstSmogWindow = win;
    }
  }

  let pm25ReductionPercent = 0;
  if (
    worstSmogWindow &&
    bestOutdoorWindow &&
    worstSmogWindow.avgPm25 > 0 &&
    worstSmogWindow.avgPm25 > bestOutdoorWindow.avgPm25
  ) {
    const rawReduction =
      ((worstSmogWindow.avgPm25 - bestOutdoorWindow.avgPm25) / worstSmogWindow.avgPm25) * 100;
    pm25ReductionPercent = Number(rawReduction.toFixed(1));
  }

  let bestVentilationWindow: RollingWindow | null = null;
  let ventilationReason = "";

  if (bestOutdoorWindow && bestOutdoorWindow.avgNaqi <= VENTILATION_SAFE_NAQI_MAX) {
    bestVentilationWindow = bestOutdoorWindow;
    ventilationReason = `Cleanest daytime window from ${formatHour(bestOutdoorWindow.startHour)} to ${formatHour(bestOutdoorWindow.endHour)} has NAQI ${bestOutdoorWindow.avgNaqi} (${bestOutdoorWindow.category}). Safe for brief open-window ventilation.`;
  } else {
    const cleanestNaqi = bestOutdoorWindow ? bestOutdoorWindow.avgNaqi : 0;
    ventilationReason = `Outdoor air remains too polluted for open-window ventilation (cleanest daytime NAQI is ${cleanestNaqi} > 100). Keep windows sealed and run indoor air filtration.`;
  }

  return {
    dayparts,
    bestOutdoorWindow,
    worstSmogWindow,
    pm25ReductionPercent,
    bestVentilationWindow,
    ventilationReason,
    forecastCount: forecast.length,
  };
}
