"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion, useSpring, useTransform } from "framer-motion";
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
import { HourlyChartSvg } from "@/components/chart/HourlyChartSvg";
import { HourlyTooltipCard } from "@/components/chart/HourlyTooltipCard";
import { HourlyXAxisTicks } from "@/components/chart/HourlyXAxisTicks";
import { WindowBandBadges } from "@/components/chart/WindowBandBadges";

/** Props for the interactive 24–36 hour diurnal PM2.5 exposure curve chart. */
export interface HourlyExposureChartProps {
  hourlyForecast: HourlyAirPoint[];
  bestWindow: RollingWindow | null;
  worstWindow: RollingWindow | null;
}

const MAX_FORECAST_POINTS = 36;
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

  const points = useMemo(
    () => (hourlyForecast || []).slice(0, MAX_FORECAST_POINTS),
    [hourlyForecast]
  );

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
              className={`w-3 h-3 rounded-xs border ${NAQI_THEMES.Good.badgeBg}`}
              aria-hidden="true"
            />
            <span>Best 2h Window</span>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-xs border ${NAQI_THEMES["Very Poor"].badgeBg}`}
              aria-hidden="true"
            />
            <span>Peak Smog Window</span>
          </div>
        </div>
      </div>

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
        <WindowBandBadges bestSpan={bestSpan} worstSpan={worstSpan} />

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
            <HourlyChartSvg
              svgRef={svgRef}
              coords={coords}
              columns={columns}
              linePath={linePath}
              areaPath={areaPath}
              animationKey={`${points[0]?.timeIso ?? "empty"}-${points.length}`}
              shouldReduceMotion={shouldReduceMotion}
              bestSpan={bestSpan}
              worstSpan={worstSpan}
              tangentData={tangentData}
              activeCoord={activeCoord}
              springX={springX}
              springY={springY}
              dotLeftPct={dotLeftPct}
              dotTopPct={dotTopPct}
              onScrubClientX={scrubFromClientX}
              onActivateIndex={setActivePointIndex}
            />
            <HourlyTooltipCard activeCoord={activeCoord} chartWidth={width} />
          </div>
        </div>

        <HourlyXAxisTicks xTicks={xTicks} />
      </div>
    </div>
  );
}
