/**
 * Monotone cubic Hermite spline path builder, posture label mappers, and
 * rolling-window index matching helpers shared across charts.
 */

import { NaqiCategory } from "@/types/air-quality";
import { RollingWindow } from "@/lib/calculators/exposure-windows";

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
export function findMatchingStartIndex(win: RollingWindow | null, coords: PlotPoint[]): number {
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
