import { HourlyAirPoint, NaqiCategory } from "@/types/air-quality";
import { RollingWindow, parseHourFromIso } from "@/lib/calculators/exposure-windows";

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

/** Mapped SVG coordinate and telemetry payload for a single forecast hour. */
export interface PlotPoint {
  x: number;
  y: number;
  pm25: number;
  deltaPm25: number | null;
  pm10: number | null;
  naqi: number;
  category: NaqiCategory;
  hour: number;
  timeIso: string;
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

/** Instantaneous derivative tangent segment centered on the active hovered hour. */
export interface TangentSegmentData {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeColor: string;
  dPm25: number;
  trendLabel: string;
  trendClass: string;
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

/**
 * Generates a Fritsch-Carlson monotone cubic Hermite SVG path string through ordered XY points
 * so smooth curves never overshoot between sharp pollution peaks.
 */
export function buildMonotoneSplinePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  }

  const n = coords.length;
  const dx: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const deltaX = Math.max(0.0001, coords[i + 1].x - coords[i].x);
    dx.push(deltaX);
    slopes.push((coords[i + 1].y - coords[i].y) / deltaX);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const m0 = slopes[i - 1];
      const m1 = slopes[i];
      const d0 = dx[i - 1];
      const d1 = dx[i];
      const common = d0 + d1;
      tangents[i] = (3 * common) / ((common + d1) / m0 + (common + d0) / m1);
    }
  }

  let path = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = coords[i].x + h;
    const cp1y = coords[i].y + h * tangents[i];
    const cp2x = coords[i + 1].x - h;
    const cp2y = coords[i + 1].y - h * tangents[i + 1];
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(
      1
    )}, ${coords[i + 1].x.toFixed(1)} ${coords[i + 1].y.toFixed(1)}`;
  }

  return path;
}

/** Maps a CPCB NAQI score to a concise outdoor safety posture label. */
export function getSafetyPostureLabel(naqi: number): "Safe" | "Caution" | "Avoid Outdoors" {
  if (naqi <= 100) return "Safe";
  if (naqi <= 200) return "Caution";
  return "Avoid Outdoors";
}

/** Returns the semantic foreground utility class corresponding to a CPCB NAQI posture. */
export function getPostureTextClass(naqi: number): string {
  if (naqi <= 100) return "text-success";
  if (naqi <= 200) return "text-warning";
  return "text-danger";
}

/**
 * Matches a rolling 2-hour window onto plotted chart coordinates reliably, including
 * when global selection differs in ISO formatting or falls beyond the chart slice.
 */
export function findMatchingStartIndex(
  win: RollingWindow | null,
  coords: PlotPoint[]
): number {
  if (!win || coords.length === 0) return -1;

  const exactIdx = coords.findIndex((p) => p.timeIso === win.startTimeIso);
  if (exactIdx !== -1) return exactIdx;

  const targetMs = Date.parse(win.startTimeIso);
  if (Number.isFinite(targetMs)) {
    const epochIdx = coords.findIndex((p) => Date.parse(p.timeIso) === targetMs);
    if (epochIdx !== -1) return epochIdx;
  }

  let fallbackIdx = -1;
  let smallestDelta = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    if (coords[i].hour === win.startHour) {
      const avgLocal = (coords[i].pm25 + coords[i + 1].pm25) / 2;
      const delta = Math.abs(avgLocal - win.avgPm25);
      if (delta < smallestDelta) {
        smallestDelta = delta;
        fallbackIdx = i;
      }
    }
  }
  if (fallbackIdx !== -1) return fallbackIdx;

  return coords.findIndex((p) => p.hour === win.startHour);
}

/**
 * Maps an hourly air-quality series into SVG path strings, Voronoi-style pointer hit columns,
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
      maxPm25: 120,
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
  const safeMax = Math.max(maxCityPm25 * 1.2, 20);

  const coords: PlotPoint[] = points.map((p, idx) => {
    const x =
      points.length > 1
        ? paddingX + (idx / (points.length - 1)) * chartWidth
        : paddingX + chartWidth / 2;
    const pm25Val =
      typeof p.pm25 === "number" && Number.isFinite(p.pm25) ? Math.max(0, p.pm25) : 0;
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
    const rightEdge =
      idx === coords.length - 1 ? width - paddingX : (c.x + coords[idx + 1].x) / 2;
    return { x: leftEdge, w: Math.max(8, rightEdge - leftEdge) };
  });

  const xTicks: XAxisTick[] = [];
  if (coords.length <= 5) {
    coords.forEach((pt, idx) => {
      xTicks.push({
        ...pt,
        pct: (pt.x / width) * 100,
        isFirst: idx === 0,
        isLast: coords.length > 1 && idx === coords.length - 1,
      });
    });
  } else {
    const seenIndices = new Set<number>();
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      const idx = Math.round(frac * (coords.length - 1));
      if (!seenIndices.has(idx)) {
        seenIndices.add(idx);
        xTicks.push({
          ...coords[idx],
          pct: (coords[idx].x / width) * 100,
          isFirst: idx === 0,
          isLast: idx === coords.length - 1,
        });
      }
    }
  }

  return { coords, maxPm25: safeMax, linePath, areaPath, columns, xTicks };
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

/**
 * Computes a centered central-difference tangent segment and slope classification
 * at the hovered/selected forecast hour.
 */
export function computeTangentSlope(
  activePointIndex: number | null,
  coords: PlotPoint[]
): TangentSegmentData | null {
  if (activePointIndex === null || coords.length === 0) return null;
  const current = coords[activePointIndex];
  if (!current) return null;

  const prevIdx = Math.max(0, activePointIndex - 1);
  const nextIdx = Math.min(coords.length - 1, activePointIndex + 1);
  const prevPt = coords[prevIdx];
  const nextPt = coords[nextIdx];

  const hourDelta = Math.max(1, nextIdx - prevIdx);
  const dPm25 = (nextPt.pm25 - prevPt.pm25) / hourDelta;

  const dx = nextPt.x - prevPt.x;
  const dy = nextPt.y - prevPt.y;
  const angleRad = dx !== 0 ? Math.atan2(dy, dx) : 0;

  const segLen = 18;
  const x1 = current.x - segLen * Math.cos(angleRad);
  const y1 = current.y - segLen * Math.sin(angleRad);
  const x2 = current.x + segLen * Math.cos(angleRad);
  const y2 = current.y + segLen * Math.sin(angleRad);

  let strokeColor = "var(--accent-primary)";
  let trendLabel = `${dPm25 >= 0 ? "+" : ""}${dPm25.toFixed(1)} µg/m³/hr (Steady)`;
  let trendClass = "text-accent";

  if (dPm25 > 3) {
    strokeColor = "var(--chart-trend-rising)";
    trendLabel = `+${dPm25.toFixed(1)} µg/m³/hr (Accumulating)`;
    trendClass = "text-danger-icon";
  } else if (dPm25 < -3) {
    strokeColor = "var(--chart-trend-clearing)";
    trendLabel = `${dPm25.toFixed(1)} µg/m³/hr (Clearing)`;
    trendClass = "text-success";
  }

  return { x1, y1, x2, y2, strokeColor, dPm25, trendLabel, trendClass };
}
