"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { HourlyAirPoint } from "@/types/air-quality";
import { RollingWindow } from "@/lib/calculators/exposure-windows";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import {
  DIURNAL_CHART_VIEWBOX,
  computeDiurnalGeometry,
  computeTangentSlope,
  computeWindowSpan,
  getSafetyPostureLabel,
} from "@/lib/charts/diurnal-geometry";
import { HourlyTooltipCard } from "@/components/chart/HourlyTooltipCard";

/** Props for the interactive 24–36 hour diurnal PM2.5 exposure curve chart. */
export interface HourlyExposureChartProps {
  hourlyForecast: HourlyAirPoint[];
  bestWindow: RollingWindow | null;
  worstWindow: RollingWindow | null;
}

const { width, height, paddingX, paddingY, chartHeight } = DIURNAL_CHART_VIEWBOX;

/**
 * Interactive SVG diurnal PM2.5 exposure scrubber with shaded Best 2h and Peak Smog
 * window bands, spring-tracked crosshair, tangent slope derivative, and keyboard scrubbing.
 */
export function HourlyExposureChart({
  hourlyForecast,
  bestWindow,
  worstWindow,
}: HourlyExposureChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const prevActiveIdxRef = useRef<number | null>(null);

  const points = useMemo(() => (hourlyForecast || []).slice(0, 36), [hourlyForecast]);

  const { coords, maxPm25, linePath, areaPath, columns, xTicks } = useMemo(
    () => computeDiurnalGeometry(points, DIURNAL_CHART_VIEWBOX),
    [points]
  );

  const bestSpan = useMemo(
    () => computeWindowSpan(bestWindow, coords, DIURNAL_CHART_VIEWBOX),
    [bestWindow, coords]
  );

  const worstSpan = useMemo(
    () => computeWindowSpan(worstWindow, coords, DIURNAL_CHART_VIEWBOX),
    [worstWindow, coords]
  );

  const tangentData = useMemo(
    () => computeTangentSlope(activePointIndex, coords),
    [activePointIndex, coords]
  );

  const springX = useSpring(paddingX, { stiffness: 340, damping: 32 });
  const springY = useSpring(paddingY + chartHeight, { stiffness: 340, damping: 32 });
  const dotLeftPct = useTransform(springX, (v) => `${(v / width) * 100}%`);
  const dotTopPct = useTransform(springY, (v) => `${(v / height) * 100}%`);

  const activeCoord =
    activePointIndex !== null && coords[activePointIndex] ? coords[activePointIndex] : null;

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

  const isBandClose =
    bestSpan !== null &&
    worstSpan !== null &&
    Math.abs(bestSpan.centerPct - worstSpan.centerPct) < 34;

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
      setActivePointIndex((prev) => (prev === null ? 0 : Math.min(coords.length - 1, prev + 1)));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActivePointIndex((prev) => (prev === null ? coords.length - 1 : Math.max(0, prev - 1)));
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

  return (
    <div className="bg-surface border border-subtle rounded-xl p-5 sm:p-6 elevation-1">
      <div className="sr-only" aria-live="polite">
        {srSummary}
      </div>

      <div className="sr-only" role="status" aria-live="polite">
        {activeCoord
          ? `${activeCoord.hour.toString().padStart(2, "0")}:00 IST, PM2.5 ${activeCoord.pm25.toFixed(
              1
            )} µg/m³, NAQI ${activeCoord.naqi}, ${activeCoord.category}, ${getSafetyPostureLabel(
              activeCoord.naqi
            )}.`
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
          <div
            aria-hidden="true"
            className="w-8 shrink-0 flex flex-col justify-between text-right py-1 text-xs font-mono tabular-nums text-ink-muted"
          >
            <span>{Math.round(maxPm25)}</span>
            <span>{Math.round(maxPm25 * 0.5)}</span>
            <span>0</span>
          </div>

          <div className="relative flex-1 min-w-0">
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

                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = paddingY + chartHeight * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={paddingX}
                      y1={y}
                      x2={width - paddingX}
                      y2={y}
                      stroke={ratio === 0 ? "var(--border-control)" : "var(--border-subtle)"}
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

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

            <HourlyTooltipCard activeCoord={activeCoord} chartWidth={width} />
          </div>
        </div>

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
