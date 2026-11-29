import { HourlyAirPoint } from "@/types/air-quality";
import { RollingWindow, parseHourFromIso } from "@/lib/calculators/exposure-windows";
import {
  PlotPoint,
  buildMonotoneSplinePath,
  findMatchingStartIndex,
} from "@/lib/charts/spline-path";

export type { PlotPoint };
export type { TangentSegmentData } from "@/lib/charts/slope-geometry";
export {
  buildMonotoneSplinePath,
  findMatchingStartIndex,
  getPostureTextClass,
  getSafetyPostureLabel,
} from "@/lib/charts/spline-path";
export { computeTangentSlope } from "@/lib/charts/slope-geometry";

/** SVG viewBox constants for the 24–36 hour diurnal PM2.5 curve. */
export const DIURNAL_CHART_VIEWBOX = {
  width: 800,
  height: 220,
  paddingX: 6,
  paddingY: 8,
  chartWidth: 788,
  chartHeight: 204,
} as const;

export interface ChartViewBox {
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
  chartWidth: number;
  chartHeight: number;
}

/** Sampled X-axis label anchor aligned beneath the SVG curve. */
export interface XAxisTick extends PlotPoint {
  pct: number;
  isFirst: boolean;
  isLast: boolean;
}

/** Horizontal highlight band spanning a 2-hour rolling outdoor/smog window. */
export interface WindowBandSpan {
  x: number;
  width: number;
  centerPct: number;
  labelHours: string;
}

/** Complete computed SVG geometry and hit columns for the diurnal exposure curve. */
export interface DiurnalGeometry {
  coords: PlotPoint[];
  maxPm25: number;
  linePath: string;
  areaPath: string;
  columns: Array<{ x: number; w: number }>;
  xTicks: XAxisTick[];
}

const DEFAULT_FALLBACK_MAX_PM25 = 120;
const MIN_SCALE_MAX_PM25 = 20;
const MIN_HIT_COLUMN_WIDTH = 8;

function buildXAxisTicks(coords: PlotPoint[], width: number): XAxisTick[] {
  const ticks: XAxisTick[] = [];
  if (coords.length <= 5) {
    coords.forEach((pt, idx) => {
      ticks.push({
        ...pt,
        pct: (pt.x / width) * 100,
        isFirst: idx === 0,
        isLast: coords.length > 1 && idx === coords.length - 1,
      });
    });
    return ticks;
  }

  const seenIndices = new Set<number>();
  for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
    const idx = Math.round(frac * (coords.length - 1));
    if (!seenIndices.has(idx)) {
      seenIndices.add(idx);
      ticks.push({
        ...coords[idx],
        pct: (coords[idx].x / width) * 100,
        isFirst: idx === 0,
        isLast: idx === coords.length - 1,
      });
    }
  }
  return ticks;
}

/**
 * Maps an hourly air-quality series into SVG path strings, pointer hit columns,
 * and evenly sampled X-axis hour ticks.
 */
export function computeDiurnalGeometry(
  points: HourlyAirPoint[],
  viewBox: ChartViewBox = DIURNAL_CHART_VIEWBOX
): DiurnalGeometry {
  const { width, paddingX, paddingY, chartWidth, chartHeight } = viewBox;
  if (points.length === 0) {
    return {
      coords: [],
      maxPm25: DEFAULT_FALLBACK_MAX_PM25,
      linePath: "",
      areaPath: "",
      columns: [],
      xTicks: [],
    };
  }

  const maxCityPm25 = Math.max(
    ...points.map((p) =>
      typeof p.pm25 === "number" && Number.isFinite(p.pm25) ? Math.max(0, p.pm25) : 0
    ),
    0
  );
  const safeMax = Math.max(maxCityPm25 * 1.2, MIN_SCALE_MAX_PM25);

  const coords: PlotPoint[] = points.map((p, idx) => {
    const x =
      points.length > 1
        ? paddingX + (idx / (points.length - 1)) * chartWidth
        : paddingX + chartWidth / 2;
    const pm25Val = typeof p.pm25 === "number" && Number.isFinite(p.pm25) ? Math.max(0, p.pm25) : 0;
    const prevPm25Val =
      idx > 0
        ? typeof points[idx - 1].pm25 === "number" && Number.isFinite(points[idx - 1].pm25)
          ? Math.max(0, points[idx - 1].pm25 as number)
          : 0
        : null;
    const pm10Val =
      typeof p.pm10 === "number" && Number.isFinite(p.pm10) ? Math.max(0, p.pm10) : null;
    const y = paddingY + chartHeight - (pm25Val / safeMax) * chartHeight;
    const hour = parseHourFromIso(p.timeIso);

    return {
      x: Number.isFinite(x) ? x : paddingX,
      y: Number.isFinite(y) ? y : paddingY + chartHeight,
      pm25: pm25Val,
      deltaPm25: prevPm25Val !== null ? Number((pm25Val - prevPm25Val).toFixed(1)) : null,
      pm10: pm10Val,
      naqi: Number.isFinite(p.estimatedNaqi) ? Math.round(p.estimatedNaqi) : 0,
      category: p.category ?? "Good",
      hour: Number.isFinite(hour) ? hour : 0,
      timeIso: p.timeIso,
    };
  });

  const linePath = buildMonotoneSplinePath(coords);
  const baselineY = (paddingY + chartHeight).toFixed(1);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(
          1
        )} ${baselineY} Z`
      : "";

  const columns = coords.map((c, idx) => {
    if (coords.length === 1) {
      return { x: paddingX, w: chartWidth };
    }
    const leftEdge = idx === 0 ? paddingX : (coords[idx - 1].x + c.x) / 2;
    const rightEdge = idx === coords.length - 1 ? width - paddingX : (c.x + coords[idx + 1].x) / 2;
    return { x: leftEdge, w: Math.max(MIN_HIT_COLUMN_WIDTH, rightEdge - leftEdge) };
  });

  return {
    coords,
    maxPm25: safeMax,
    linePath,
    areaPath,
    columns,
    xTicks: buildXAxisTicks(coords, width),
  };
}

/**
 * Computes SVG highlight band geometry and clamped horizontal pill center percentage
 * for either the Best 2h outdoor window or Peak Smog window.
 */
export function computeWindowSpan(
  win: RollingWindow | null,
  coords: PlotPoint[],
  viewBox: ChartViewBox = DIURNAL_CHART_VIEWBOX
): WindowBandSpan | null {
  const { width, paddingX } = viewBox;
  const startIndex = findMatchingStartIndex(win, coords);
  if (startIndex === -1 || !coords[startIndex] || !win) return null;

  const endIndex = Math.min(startIndex + 1, coords.length - 1);
  const leftPt = coords[startIndex].x;
  const rightPt = endIndex > startIndex ? coords[endIndex].x : leftPt + 24;
  const spanX = Math.max(paddingX, leftPt - 6);
  const spanW = Math.min(width - paddingX - spanX, Math.max(24, rightPt - leftPt + 12));
  if (!Number.isFinite(spanX) || !Number.isFinite(spanW) || spanW <= 0) {
    return null;
  }

  const rawPct = ((spanX + spanW / 2) / width) * 100;
  const centerPct = Math.min(86, Math.max(14, rawPct));
  const labelHours = `${win.startHour.toString().padStart(2, "0")}:00–${win.endHour
    .toString()
    .padStart(2, "0")}:00`;
  return { x: spanX, width: spanW, centerPct, labelHours };
}
