"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { HourlyAirPoint } from "@/types/air-quality";
import { parseHourFromIso, RollingWindow } from "@/lib/calculators/exposure-windows";
import { buildMonotoneSplinePath } from "@/lib/charts/diurnal-geometry";

/** Props for the dark obsidian landing card 24-hour PM2.5 sparkline preview. */
export interface MiniSoundingSparklineProps {
  forecast: HourlyAirPoint[];
  bestWindow: RollingWindow | null;
  accentStroke: string;
}

/**
 * Compact 24-hour PM2.5 sounding curve preview rendered inside `LiveCitySoundingCard`,
 * highlighting the optimal outdoor window.
 */
export function MiniSoundingSparkline({
  forecast,
  bestWindow,
  accentStroke,
}: MiniSoundingSparklineProps) {
  const shouldReduceMotion = useReducedMotion();
  const points = (forecast || []).slice(0, 24);
  if (points.length === 0) {
    return (
      <div className="h-24 rounded-lg bg-obsidian-elevated border border-dark flex items-center justify-center text-xs text-ink-on-dark-muted">
        Hourly forecast curve unavailable for this station.
      </div>
    );
  }

  const width = 420;
  const height = 88;
  const padX = 8;
  const padY = 10;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const maxCityPm25 = Math.max(
    ...points.map((p) =>
      typeof p.pm25 === "number" && isFinite(p.pm25) ? Math.max(0, p.pm25) : 0
    ),
    0
  );
  const maxPm25 = Math.max(maxCityPm25 * 1.3, 15);

  const coords = points.map((p, idx) => {
    const val =
      typeof p.pm25 === "number" && isFinite(p.pm25) ? Math.max(0, p.pm25) : 0;
    const x =
      points.length > 1
        ? padX + (idx / (points.length - 1)) * chartW
        : padX + chartW / 2;
    const y = padY + chartH - (val / maxPm25) * chartH;
    return {
      x: isFinite(x) ? x : padX,
      y: isFinite(y)
        ? Math.max(padY, Math.min(padY + chartH, y))
        : padY + chartH,
    };
  });

  const linePath = buildMonotoneSplinePath(coords);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padY + chartH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + chartH).toFixed(1)} Z`
      : "";

  let bestSpan: { x: number; w: number } | null = null;
  if (bestWindow && points.length > 1) {
    let startIdx = points.findIndex((p) => p.timeIso === bestWindow.startTimeIso);
    if (startIdx < 0) {
      startIdx = points.findIndex(
        (p) => parseHourFromIso(p.timeIso) === bestWindow.startHour
      );
    }
    if (startIdx >= 0 && coords[startIdx]) {
      const endIdx = Math.min(startIdx + 1, coords.length - 1);
      const x1 = coords[startIdx].x;
      const x2 = coords[endIdx].x;
      bestSpan = { x: x1, w: Math.max(18, x2 - x1) };
    }
  }

  return (
    <div className="rounded-lg bg-obsidian-elevated border border-dark p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-on-dark-muted mb-2">
        <span className="font-semibold text-ink-on-dark">Next 24h PM2.5 Profile</span>
        {bestWindow && (
          <span className="font-mono tabular-nums text-accent-on-dark font-semibold">
            Cleanest {bestWindow.startHour.toString().padStart(2, "0")}:00–
            {bestWindow.endHour.toString().padStart(2, "0")}:00 IST
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-22 overflow-visible block"
        role="img"
        aria-label="24-hour PM2.5 sounding curve preview"
      >
        <defs>
          <linearGradient id="landingObsidianFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-on-dark)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--accent-on-dark)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={padY + chartH / 2}
          x2={width - padX}
          y2={padY + chartH / 2}
          stroke="var(--border-dark)"
          strokeDasharray="3 3"
        />

        {bestSpan && (
          <rect
            x={bestSpan.x}
            y={padY}
            width={bestSpan.w}
            height={chartH}
            rx={2}
            fill="var(--sparkline-best-fill)"
          />
        )}

        {areaPath && <path d={areaPath} fill="url(#landingObsidianFill)" />}
        {linePath && (
          <motion.path
            key={`${points[0]?.timeIso ?? "empty"}-${points.length}`}
            d={linePath}
            fill="none"
            stroke={accentStroke}
            strokeWidth={2.2}
            strokeLinecap="round"
            initial={shouldReduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.75, ease: [0.16, 1, 0.3, 1] }
            }
          />
        )}

        {coords.length === 1 && (
          <circle
            cx={coords[0].x}
            cy={coords[0].y}
            r={4}
            fill="var(--bg-obsidian)"
            stroke="var(--accent-on-dark)"
            strokeWidth={2.5}
          />
        )}
      </svg>
    </div>
  );
}
