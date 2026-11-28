"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { HourlyAirPoint, NaqiCategory } from "@/types/air-quality";
import {
  RollingWindow,
  parseHourFromIso,
} from "@/lib/calculators/exposure-windows";
import { getNaqiTheme, NAQI_THEMES } from "@/lib/aqi/theme";

interface HourlyExposureChartProps {
  hourlyForecast: HourlyAirPoint[];
  bestWindow: RollingWindow | null;
  worstWindow: RollingWindow | null;
}

interface PlotPoint {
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

interface XAxisTick extends PlotPoint {
  pct: number;
  isFirst: boolean;
  isLast: boolean;
}

interface WindowBandSpan {
  x: number;
  width: number;
  centerPct: number;
  labelHours: string;
}

function buildMonotoneSplinePath(
  coords: Array<{ x: number; y: number }>
): string {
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
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(
      1
    )} ${cp2y.toFixed(1)}, ${coords[i + 1].x.toFixed(1)} ${coords[
      i + 1
    ].y.toFixed(1)}`;
  }

  return path;
}

function getSafetyPostureLabel(
  naqi: number
): "Safe" | "Caution" | "Avoid Outdoors" {
  if (naqi <= 100) return "Safe";
  if (naqi <= 200) return "Caution";
  return "Avoid Outdoors";
}

function getPostureTextClass(naqi: number): string {
  if (naqi <= 100) return "text-success";
  if (naqi <= 200) return "text-warning";
  return "text-danger";
}

/**
 * Matches a rolling 2h window onto plotted coordinates reliably, including when 48h
 * global forecast selection falls beyond the 36h chart slice or differs in ISO string formatting.
 */
function findMatchingStartIndex(
  win: RollingWindow | null,
  coords: PlotPoint[]
): number {
  if (!win || coords.length === 0) return -1;

  const exactIdx = coords.findIndex((p) => p.timeIso === win.startTimeIso);
  if (exactIdx !== -1) return exactIdx;

  const targetMs = Date.parse(win.startTimeIso);
  if (Number.isFinite(targetMs)) {
    const epochIdx = coords.findIndex(
      (p) => Date.parse(p.timeIso) === targetMs
    );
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

export function HourlyExposureChart({
  hourlyForecast,
  bestWindow,
  worstWindow,
}: HourlyExposureChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prevActiveIdxRef = useRef<number | null>(null);

  const points = useMemo(
    () => (hourlyForecast || []).slice(0, 36),
    [hourlyForecast]
  );

  const width = 800;
  const height = 220;
  const paddingX = 6;
  const paddingY = 8;
  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;

  const { coords, maxPm25, linePath, areaPath, columns, xTicks } = useMemo(() => {
    if (points.length === 0) {
      return {
        coords: [] as PlotPoint[],
        maxPm25: 120,
        linePath: "",
        areaPath: "",
        columns: [] as Array<{ x: number; w: number }>,
        xTicks: [] as XAxisTick[],
      };
    }

    const maxCityPm25 = Math.max(
      ...points.map((p) =>
        typeof p.pm25 === "number" && Number.isFinite(p.pm25)
          ? Math.max(0, p.pm25)
          : 0
      ),
      0
    );
    const safeMax = Math.max(maxCityPm25 * 1.2, 20);

    const mapped: PlotPoint[] = points.map((p, idx) => {
      const x =
        points.length > 1
          ? paddingX + (idx / (points.length - 1)) * chartWidth
          : paddingX + chartWidth / 2;
      const pm25Val =
        typeof p.pm25 === "number" && Number.isFinite(p.pm25)
          ? Math.max(0, p.pm25)
          : 0;
      const prevPm25Val =
        idx > 0
          ? typeof points[idx - 1].pm25 === "number" &&
            Number.isFinite(points[idx - 1].pm25)
            ? Math.max(0, points[idx - 1].pm25 as number)
            : 0
          : null;
      const pm10Val =
        typeof p.pm10 === "number" && Number.isFinite(p.pm10)
          ? Math.max(0, p.pm10)
          : null;
      const y = paddingY + chartHeight - (pm25Val / safeMax) * chartHeight;
      const hour = parseHourFromIso(p.timeIso);

      return {
        x: Number.isFinite(x) ? x : paddingX,
        y: Number.isFinite(y) ? y : paddingY + chartHeight,
        pm25: pm25Val,
        deltaPm25:
          prevPm25Val !== null
            ? Number((pm25Val - prevPm25Val).toFixed(1))
            : null,
        pm10: pm10Val,
        naqi: Number.isFinite(p.estimatedNaqi)
          ? Math.round(p.estimatedNaqi)
          : 0,
        category: p.category ?? "Good",
        hour: Number.isFinite(hour) ? hour : 0,
        timeIso: p.timeIso,
      };
    });

    const path = buildMonotoneSplinePath(mapped);
    const baselineY = (paddingY + chartHeight).toFixed(1);
    const area =
      mapped.length > 1
        ? `${path} L ${mapped[mapped.length - 1].x.toFixed(1)} ${baselineY} L ${mapped[0].x.toFixed(
            1
          )} ${baselineY} Z`
        : "";

    const cols = mapped.map((c, idx) => {
      if (mapped.length === 1) {
        return { x: paddingX, w: chartWidth };
      }
      const leftEdge =
        idx === 0 ? paddingX : (mapped[idx - 1].x + c.x) / 2;
      const rightEdge =
        idx === mapped.length - 1
          ? width - paddingX
          : (c.x + mapped[idx + 1].x) / 2;
      return {
        x: leftEdge,
        w: Math.max(8, rightEdge - leftEdge),
      };
    });

    const sampledTicks: XAxisTick[] = [];
    if (mapped.length <= 5) {
      mapped.forEach((pt, idx) => {
        sampledTicks.push({
          ...pt,
          pct: (pt.x / width) * 100,
          isFirst: idx === 0,
          isLast: mapped.length > 1 && idx === mapped.length - 1,
        });
      });
    } else {
      const seenIndices = new Set<number>();
      for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
        const idx = Math.round(frac * (mapped.length - 1));
        if (!seenIndices.has(idx)) {
          seenIndices.add(idx);
          sampledTicks.push({
            ...mapped[idx],
            pct: (mapped[idx].x / width) * 100,
            isFirst: idx === 0,
            isLast: idx === mapped.length - 1,
          });
        }
      }
    }

    return {
      coords: mapped,
      maxPm25: safeMax,
      linePath: path,
      areaPath: area,
      columns: cols,
      xTicks: sampledTicks,
    };
  }, [points, chartWidth, chartHeight]);

  const springX = useSpring(paddingX, { stiffness: 340, damping: 32 });
  const springY = useSpring(paddingY + chartHeight, {
    stiffness: 340,
    damping: 32,
  });
  const dotLeftPct = useTransform(springX, (v) => `${(v / width) * 100}%`);
  const dotTopPct = useTransform(springY, (v) => `${(v / height) * 100}%`);

  const activeCoord =
    activePointIndex !== null && coords[activePointIndex]
      ? coords[activePointIndex]
      : null;

  useEffect(() => {
    if (!activeCoord) {
      prevActiveIdxRef.current = null;
      return;
    }
    if (prevActiveIdxRef.current === null || shouldReduceMotion) {
      springX.jump(activeCoord.x);
      springY.jump(activeCoord.y);
    } else {
      springX.set(activeCoord.x);
      springY.set(activeCoord.y);
    }
    prevActiveIdxRef.current = activePointIndex;
  }, [activeCoord, activePointIndex, shouldReduceMotion, springX, springY]);

  if (points.length === 0) {
    return (
      <div className="bg-surface border border-subtle rounded-xl p-6 elevation-1">
        <div className="sr-only" aria-live="polite">
          No hourly forecast data available.
        </div>
        <p className="text-xs text-ink-muted text-center py-8">
          No hourly forecast data available.
        </p>
      </div>
    );
  }

  const getWindowSpan = (win: RollingWindow | null): WindowBandSpan | null => {
    const startIndex = findMatchingStartIndex(win, coords);
    if (startIndex === -1 || !coords[startIndex] || !win) return null;
    const endIndex = Math.min(startIndex + 1, coords.length - 1);
    const leftPt = coords[startIndex].x;
    const rightPt =
      endIndex > startIndex ? coords[endIndex].x : leftPt + 24;
    const spanX = Math.max(paddingX, leftPt - 6);
    const spanW = Math.min(
      width - paddingX - spanX,
      Math.max(24, rightPt - leftPt + 12)
    );
    if (!Number.isFinite(spanX) || !Number.isFinite(spanW) || spanW <= 0) {
      return null;
    }
    const rawPct = ((spanX + spanW / 2) / width) * 100;
    const centerPct = Math.min(86, Math.max(14, rawPct));
    const labelHours = `${win.startHour.toString().padStart(2, "0")}:00–${win.endHour
      .toString()
      .padStart(2, "0")}:00`;
    return { x: spanX, width: spanW, centerPct, labelHours };
  };

  const bestSpan = getWindowSpan(bestWindow);
  const worstSpan = getWindowSpan(worstWindow);
  const isBandClose =
    bestSpan !== null &&
    worstSpan !== null &&
    Math.abs(bestSpan.centerPct - worstSpan.centerPct) < 34;

  const tangentData = useMemo(() => {
    if (activePointIndex === null || coords.length === 0) return null;
    const i = activePointIndex;
    const current = coords[i];
    if (!current) return null;

    const prevIdx = Math.max(0, i - 1);
    const nextIdx = Math.min(coords.length - 1, i + 1);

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

    return {
      x1,
      y1,
      x2,
      y2,
      strokeColor,
      dPm25,
      trendLabel,
      trendClass,
    };
  }, [activePointIndex, coords]);

  const srSummary = `24-hour diurnal air quality forecast. Peak PM2.5 of ${maxPm25.toFixed(
    1
  )} µg/m³. Best outdoor window is between ${
    bestWindow?.startHour ?? "N/A"
  }:00 and ${bestWindow?.endHour ?? "N/A"}:00 with average PM2.5 of ${
    bestWindow?.avgPm25 ?? "N/A"
  } µg/m³. Worst smog window is between ${worstWindow?.startHour ?? "N/A"}:00 and ${
    worstWindow?.endHour ?? "N/A"
  }:00 with average PM2.5 of ${worstWindow?.avgPm25 ?? "N/A"} µg/m³.`;

  const scrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || coords.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const relX = ((clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    setActivePointIndex(nearest);
  };

  const handleChartKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (coords.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActivePointIndex((prev) =>
        prev === null ? 0 : Math.min(coords.length - 1, prev + 1)
      );
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActivePointIndex((prev) =>
        prev === null ? coords.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setActivePointIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActivePointIndex(coords.length - 1);
    } else if (e.key === "Escape") {
      setActivePointIndex(null);
    }
  };

  const activeTheme = activeCoord ? getNaqiTheme(activeCoord.category) : null;
  const ActiveIcon = activeTheme?.icon;
  const activeLeftPct = activeCoord ? (activeCoord.x / width) * 100 : 50;
  const alignRight = activeLeftPct > 56;
  const clampedAnchorPct = Math.min(94, Math.max(6, activeLeftPct));

  return (
    <div className="bg-surface border border-subtle rounded-xl p-5 sm:p-6 elevation-1">
      <div className="sr-only" aria-live="polite">
        {srSummary}
      </div>

      <div className="sr-only" role="status" aria-live="polite">
        {activeCoord
          ? `${activeCoord.hour.toString().padStart(2, "0")}:00 IST, PM2.5 ${activeCoord.pm25.toFixed(1)} µg/m³, NAQI ${activeCoord.naqi}, ${activeCoord.category}, ${getSafetyPostureLabel(activeCoord.naqi)}.`
          : ""}
      </div>

      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-semibold tracking-tight text-balance text-ink">
            Diurnal Exposure Curve (Next 24–36 Hours)
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Solar dispersion vs. thermal inversion trapping · Scrub curve for hourly readings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
          <div className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-[2px] border ${NAQI_THEMES.Good.badgeBg}`}
              aria-hidden="true"
            />
            <span>Best 2h Window</span>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-[2px] border ${NAQI_THEMES["Very Poor"].badgeBg}`}
              aria-hidden="true"
            />
            <span>Peak Smog Window</span>
          </div>
        </div>
      </div>

      {/* Interactive Chart Viewport with Legible HTML Axes & Window Pills */}
      <div
        role="group"
        tabIndex={0}
        aria-label="Interactive diurnal air quality scrubber. Use Left and Right arrow keys to inspect hours."
        onKeyDown={handleChartKeyDown}
        onBlur={() => setActivePointIndex(null)}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") setActivePointIndex(null);
        }}
        onPointerCancel={() => setActivePointIndex(null)}
        className="relative rounded-lg border border-subtle bg-canvas p-3 select-none"
      >
        {/* Mobile: inline wrapping row (<640px) preventing plot-edge overhang; Desktop (sm+): aligned over shaded band midpoints */}
        {(bestSpan || worstSpan) && (
          <div
            className={`flex flex-wrap items-center gap-2 mb-2.5 pl-10 sm:pl-0 sm:ml-10 sm:block sm:relative sm:mb-2 sm:transition-all sm:duration-150 ${
              isBandClose ? "sm:h-14" : "sm:h-7"
            }`}
          >
            {bestSpan && (
              <div
                data-testid="chart-best-2h-band"
                style={
                  {
                    "--band-left": `clamp(14%, ${bestSpan.centerPct}%, 86%)`,
                    "--band-top":
                      isBandClose && worstSpan && bestSpan.centerPct > worstSpan.centerPct
                        ? "28px"
                        : "0px",
                  } as React.CSSProperties
                }
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-mono font-bold tracking-wide shadow-sm whitespace-nowrap sm:absolute sm:left-[var(--band-left)] sm:top-[var(--band-top)] sm:-translate-x-1/2 sm:transition-all sm:duration-150 ${NAQI_THEMES.Good.badgeBg}`}
              >
                <span>BEST 2H</span>
                <span className="font-normal opacity-90">{bestSpan.labelHours}</span>
              </div>
            )}

            {worstSpan && (
              <div
                data-testid="chart-peak-smog-band"
                style={
                  {
                    "--band-left": `clamp(14%, ${worstSpan.centerPct}%, 86%)`,
                    "--band-top":
                      isBandClose && bestSpan && worstSpan.centerPct >= bestSpan.centerPct
                        ? "28px"
                        : "0px",
                  } as React.CSSProperties
                }
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-mono font-bold tracking-wide shadow-sm whitespace-nowrap sm:absolute sm:left-[var(--band-left)] sm:top-[var(--band-top)] sm:-translate-x-1/2 sm:transition-all sm:duration-150 ${NAQI_THEMES["Very Poor"].badgeBg}`}
              >
                <span>PEAK SMOG</span>
                <span className="font-normal opacity-90">{worstSpan.labelHours}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-stretch gap-2">
          {/* Crisp DOM HTML Y-Axis PM2.5 Ticks (never scaled inside SVG) */}
          <div
            aria-hidden="true"
            className="w-8 shrink-0 flex flex-col justify-between text-right py-1 text-xs font-mono tabular-nums text-ink-muted"
          >
            <span>{Math.round(maxPm25)}</span>
            <span>{Math.round(maxPm25 * 0.5)}</span>
            <span>0</span>
          </div>

          <div className="relative flex-1 min-w-0">
            {/* Fixed-aspect SVG Plot Wrapper for exact HTML circle dot overlay tracking */}
            <div className="relative w-full h-44 sm:h-52">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-full block overflow-visible touch-pan-y"
                preserveAspectRatio="none"
                role="img"
                aria-label="Diurnal hourly air quality curve"
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                  } catch {
                    // Ignore synthetic test events without active pointerId
                  }
                  scrubFromClientX(e.clientX);
                }}
                onPointerMove={(e) => scrubFromClientX(e.clientX)}
                onPointerUp={(e) => {
                  try {
                    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                      e.currentTarget.releasePointerCapture?.(e.pointerId);
                    }
                  } catch {
                    // Ignore release edge cases
                  }
                }}
              >
                <defs>
                  <linearGradient id="diurnalTealFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = paddingY + chartHeight * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={paddingX}
                      y1={y}
                      x2={width - paddingX}
                      y2={y}
                      stroke={
                        ratio === 0 ? "var(--border-control)" : "var(--border-subtle)"
                      }
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Shaded Peak Smog Band */}
                {worstSpan && (
                  <g>
                    <rect
                      x={worstSpan.x}
                      y={paddingY}
                      width={worstSpan.width}
                      height={chartHeight}
                      fill="var(--chart-peak-fill)"
                    />
                    <line
                      x1={worstSpan.x}
                      y1={paddingY}
                      x2={worstSpan.x + worstSpan.width}
                      y2={paddingY}
                      stroke={NAQI_THEMES["Very Poor"].accentColor}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )}

                {/* Shaded Best 2h Band */}
                {bestSpan && (
                  <g>
                    <rect
                      x={bestSpan.x}
                      y={paddingY}
                      width={bestSpan.width}
                      height={chartHeight}
                      fill="var(--chart-best-fill)"
                    />
                    <line
                      x1={bestSpan.x}
                      y1={paddingY}
                      x2={bestSpan.x + bestSpan.width}
                      y2={paddingY}
                      stroke={NAQI_THEMES.Good.accentColor}
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )}

                {/* Area Fill & Draw-On Monotone Cubic Curve */}
                {areaPath && <path d={areaPath} fill="url(#diurnalTealFill)" />}
                <motion.path
                  key={`${points[0]?.timeIso ?? "empty"}-${points.length}`}
                  d={linePath}
                  fill="none"
                  stroke="var(--ink-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  initial={shouldReduceMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.75, ease: [0.16, 1, 0.3, 1] }
                  }
                />

                {/* Tangent Slope Segment Along Instantaneous Derivative */}
                {tangentData && (
                  <line
                    data-testid="chart-tangent-slope-segment"
                    x1={tangentData.x1}
                    y1={tangentData.y1}
                    x2={tangentData.x2}
                    y2={tangentData.y2}
                    stroke={tangentData.strokeColor}
                    strokeWidth="2.5"
                    strokeDasharray="4 2.5"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    className="pointer-events-none"
                  />
                )}

                {/* Spring-Tracked Active Crosshair Guide Lines */}
                {activeCoord && (
                  <g className="pointer-events-none">
                    <motion.line
                      x1={springX}
                      y1={paddingY}
                      x2={springX}
                      y2={paddingY + chartHeight}
                      stroke="var(--accent-primary)"
                      strokeWidth="1.5"
                      vectorEffect="non-scaling-stroke"
                    />
                    <motion.line
                      x1={paddingX}
                      y1={springY}
                      x2={springX}
                      y2={springY}
                      stroke="var(--border-control)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                )}

                {/* Full-Column Hit Targets per Hour */}
                {coords.map((c, idx) => {
                  const col = columns[idx];
                  if (!col) return null;
                  return (
                    <rect
                      key={`hit-${idx}`}
                      data-testid={`hour-hit-${idx}`}
                      x={col.x}
                      y={paddingY}
                      width={col.w}
                      height={chartHeight}
                      fill="transparent"
                      className="cursor-crosshair"
                      onPointerEnter={() => setActivePointIndex(idx)}
                      onPointerMove={() => setActivePointIndex(idx)}
                      onPointerDown={() => setActivePointIndex(idx)}
                    />
                  );
                })}
              </svg>

              {/* Undistorted HTML Single-Point Marker */}
              {coords.length === 1 && !activeCoord && (
                <span
                  aria-hidden="true"
                  style={{
                    left: `${(coords[0].x / width) * 100}%`,
                    top: `${(coords[0].y / height) * 100}%`,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-surface border-2 border-accent"
                />
              )}

              {/* Undistorted Concentric Node Ring Overlay (immune to SVG aspect-ratio squashing) */}
              {activeCoord && (
                <motion.span
                  aria-hidden="true"
                  style={{
                    left: dotLeftPct,
                    top: dotTopPct,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-surface border-2 border-accent flex items-center justify-center shadow-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                </motion.span>
              )}
            </div>

            {/* Clamped Floating / Mobile Inline Docked Tooltip Card */}
            <AnimatePresence>
              {activeCoord && activeTheme && ActiveIcon && (
                <div
                  data-testid="chart-floating-tooltip"
                  style={{
                    left: `${clampedAnchorPct}%`,
                    top: "8px",
                    transform: alignRight
                      ? "translateX(calc(-100% - 10px))"
                      : "translateX(10px)",
                  }}
                  className="chart-tooltip-responsive pointer-events-none mt-2 w-full sm:mt-0 sm:w-56 sm:absolute sm:z-20"
                >
                  <motion.div
                    key="chart-tooltip-card"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.12 }}
                    className="rounded-lg border border-control bg-surface p-3 elevation-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
                      <span className="font-mono tabular-nums font-semibold text-ink">
                        {activeCoord.hour.toString().padStart(2, "0")}:00 IST
                      </span>
                      <span
                        className={`font-semibold ${getPostureTextClass(
                          activeCoord.naqi
                        )}`}
                      >
                        {getSafetyPostureLabel(activeCoord.naqi)}
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="rounded bg-subtle px-2 py-1.5">
                        <span className="text-xs text-ink-muted block">
                          PM2.5
                        </span>
                        <span className="font-mono tabular-nums font-bold text-ink">
                          {activeCoord.pm25.toFixed(1)} µg/m³
                        </span>
                      </div>
                      <div className="rounded bg-subtle px-2 py-1.5">
                        <span className="text-xs text-ink-muted block">PM10</span>
                        <span className="font-mono tabular-nums font-bold text-ink">
                          {activeCoord.pm10 !== null
                            ? `${activeCoord.pm10.toFixed(1)} µg/m³`
                            : "—"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${activeTheme.badgeBg}`}
                      >
                        <ActiveIcon
                          className="w-3 h-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{activeCoord.category}</span>
                      </span>
                      <span className="font-mono tabular-nums font-bold text-ink">
                        NAQI {activeCoord.naqi}
                      </span>
                    </div>

                    {activeCoord.deltaPm25 !== null && (
                      <div
                        data-testid="chart-tooltip-slope"
                        className="mt-2 pt-1.5 border-t border-subtle font-mono tabular-nums text-xs"
                      >
                        {activeCoord.deltaPm25 > 3 ? (
                          <span className="font-semibold text-danger">
                            ↗ +{activeCoord.deltaPm25.toFixed(1)} µg/m³/hr · Rising
                          </span>
                        ) : activeCoord.deltaPm25 < -3 ? (
                          <span className="font-semibold text-success">
                            ↘ {activeCoord.deltaPm25.toFixed(1)} µg/m³/hr · Clearing
                          </span>
                        ) : (
                          <span className="text-ink-secondary">
                            → {activeCoord.deltaPm25 >= 0 ? "+" : ""}
                            {activeCoord.deltaPm25.toFixed(1)} µg/m³/hr · Steady
                          </span>
                        )}
                      </div>
                    )}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Edge-Clamped Percentage DOM HTML X-Axis Hour Markers */}
        <div
          aria-hidden="true"
          className="relative h-5 ml-10 mt-2 text-xs font-mono tabular-nums text-ink-muted"
        >
          {xTicks.map((tick, i) => {
            const leftStyle = tick.isFirst
              ? "0%"
              : tick.isLast
              ? "100%"
              : `${tick.pct.toFixed(2)}%`;
            const translateClass = tick.isFirst
              ? "translate-x-0 text-left"
              : tick.isLast
              ? "-translate-x-full text-right"
              : "-translate-x-1/2 text-center";

            return (
              <span
                key={`x-tick-${i}-${tick.hour}`}
                style={{ left: leftStyle }}
                className={`absolute top-0 ${translateClass} whitespace-nowrap`}
              >
                {tick.hour.toString().padStart(2, "0")}:00
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
