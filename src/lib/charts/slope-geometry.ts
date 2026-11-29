import type { PlotPoint } from "@/lib/charts/spline-path";

const TANGENT_HALF_LENGTH = 18;
const SLOPE_THRESHOLD_UG_HR = 3;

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

/**
 * Computes a centered central-difference tangent segment and slope classification
 * at the hovered or selected forecast hour.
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
  const angleRad = nextPt.x !== prevPt.x ? Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x) : 0;

  let strokeColor = "var(--accent-primary)";
  let trendLabel = `${dPm25 >= 0 ? "+" : ""}${dPm25.toFixed(1)} µg/m³/hr (Steady)`;
  let trendClass = "text-accent";

  if (dPm25 > SLOPE_THRESHOLD_UG_HR) {
    strokeColor = "var(--chart-trend-rising)";
    trendLabel = `+${dPm25.toFixed(1)} µg/m³/hr (Accumulating)`;
    trendClass = "text-danger-icon";
  } else if (dPm25 < -SLOPE_THRESHOLD_UG_HR) {
    strokeColor = "var(--chart-trend-clearing)";
    trendLabel = `${dPm25.toFixed(1)} µg/m³/hr (Clearing)`;
    trendClass = "text-success";
  }

  return {
    x1: current.x - TANGENT_HALF_LENGTH * Math.cos(angleRad),
    y1: current.y - TANGENT_HALF_LENGTH * Math.sin(angleRad),
    x2: current.x + TANGENT_HALF_LENGTH * Math.cos(angleRad),
    y2: current.y + TANGENT_HALF_LENGTH * Math.sin(angleRad),
    strokeColor,
    dPm25,
    trendLabel,
    trendClass,
  };
}
