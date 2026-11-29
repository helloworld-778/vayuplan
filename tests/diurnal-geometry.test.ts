import { describe, it, expect } from "vitest";
import { HourlyAirPoint } from "@/types/air-quality";
import { RollingWindow } from "@/lib/calculators/exposure-windows";
import {
  DIURNAL_CHART_VIEWBOX,
  buildMonotoneSplinePath,
  computeDiurnalGeometry,
  computeTangentSlope,
  computeWindowSpan,
  findMatchingStartIndex,
} from "@/lib/charts/diurnal-geometry";

function makeHourlySeries(pm25Values: number[]): HourlyAirPoint[] {
  return pm25Values.map((pm25, idx) => ({
    timeIso: `2026-11-29T${idx.toString().padStart(2, "0")}:00+05:30`,
    pm25,
    pm10: pm25 * 1.4,
    estimatedNaqi: Math.round(pm25 * 2),
    category: pm25 > 90 ? "Poor" : "Moderate",
  }));
}

describe("diurnal-geometry pure math helpers", () => {
  it("handles empty, single-point, and flat series in buildMonotoneSplinePath", () => {
    expect(buildMonotoneSplinePath([])).toBe("");
    expect(buildMonotoneSplinePath([{ x: 12.34, y: 45.67 }])).toBe("M 12.3 45.7");

    const flat = buildMonotoneSplinePath([
      { x: 0, y: 100 },
      { x: 50, y: 100 },
      { x: 100, y: 100 },
    ]);
    expect(flat).toContain("M 0.0 100.0");
    expect(flat).toContain("C ");
    expect(flat).not.toContain("NaN");
  });

  it("maps empty forecast and handles null pollutants safely", () => {
    const empty = computeDiurnalGeometry([]);
    expect(empty.coords).toHaveLength(0);
    expect(empty.linePath).toBe("");

    const sparse = computeDiurnalGeometry([
      {
        timeIso: "2026-11-29T06:00+05:30",
        pm25: null,
        pm10: null,
        estimatedNaqi: 50,
        category: "Good",
      },
    ]);
    expect(sparse.coords).toHaveLength(1);
    expect(sparse.coords[0].pm25).toBe(0);
    expect(sparse.xTicks).toHaveLength(1);
    expect(sparse.columns[0].w).toBe(DIURNAL_CHART_VIEWBOX.chartWidth);
  });

  it("matches rolling windows by exact ISO, epoch timestamp, and hour fallback", () => {
    const series = makeHourlySeries([140, 120, 95, 70, 65, 80, 110, 150]);
    const { coords } = computeDiurnalGeometry(series);

    const exactWin: RollingWindow = {
      startTimeIso: "2026-11-29T03:00+05:30",
      endTimeIso: "2026-11-29T05:00+05:30",
      startHour: 3,
      endHour: 5,
      avgPm25: 67.5,
      avgNaqi: 135,
      category: "Moderate",
    };
    expect(findMatchingStartIndex(exactWin, coords)).toBe(3);

    // Equivalent UTC epoch string representing 04:00+05:30 (2026-11-28T22:30:00Z)
    const utcEpochWin: RollingWindow = {
      ...exactWin,
      startTimeIso: "2026-11-28T22:30:00Z",
      startHour: 4,
    };
    expect(findMatchingStartIndex(utcEpochWin, coords)).toBe(4);

    // Out-of-range ISO falls back to matching wall-clock hour
    const hourFallbackWin: RollingWindow = {
      ...exactWin,
      startTimeIso: "2026-11-30T02:00+05:30",
      startHour: 2,
      avgPm25: 82.5,
    };
    expect(findMatchingStartIndex(hourFallbackWin, coords)).toBe(2);
    expect(findMatchingStartIndex(null, coords)).toBe(-1);
  });

  it("clamps window spans inside 14%–86% and formats 24h bounds", () => {
    const series = makeHourlySeries([60, 55, 80, 120, 180, 160]);
    const { coords } = computeDiurnalGeometry(series);

    const edgeWindow: RollingWindow = {
      startTimeIso: series[0].timeIso,
      endTimeIso: series[1].timeIso,
      startHour: 0,
      endHour: 2,
      avgPm25: 57.5,
      avgNaqi: 115,
      category: "Moderate",
    };

    const span = computeWindowSpan(edgeWindow, coords);
    expect(span).not.toBeNull();
    expect(span!.centerPct).toBeGreaterThanOrEqual(14);
    expect(span!.centerPct).toBeLessThanOrEqual(86);
    expect(span!.labelHours).toBe("00:00–02:00");
    expect(computeWindowSpan(null, coords)).toBeNull();
  });

  it("computes central-difference tangent slopes for rising, clearing, and steady regimes", () => {
    // Index 1: (100 -> 140 over 2h => +20 µg/m³/hr Rising)
    // Index 3: (150 -> 110 over 2h => -20 µg/m³/hr Clearing)
    // Index 5: (100 -> 102 over 2h => +1 µg/m³/hr Steady)
    const series = makeHourlySeries([100, 120, 140, 150, 125, 110, 100, 101, 102]);
    const { coords } = computeDiurnalGeometry(series);

    const rising = computeTangentSlope(1, coords);
    expect(rising?.trendLabel).toContain("Accumulating");
    expect(rising?.dPm25).toBeGreaterThan(3);

    const clearing = computeTangentSlope(4, coords);
    expect(clearing?.trendLabel).toContain("Clearing");
    expect(clearing?.dPm25).toBeLessThan(-3);

    const steady = computeTangentSlope(7, coords);
    expect(steady?.trendLabel).toContain("Steady");
    expect(Math.abs(steady!.dPm25)).toBeLessThanOrEqual(3);

    expect(computeTangentSlope(null, coords)).toBeNull();
    expect(computeTangentSlope(99, coords)).toBeNull();
  });
});
