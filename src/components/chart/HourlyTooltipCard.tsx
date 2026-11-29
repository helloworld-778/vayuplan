"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getNaqiTheme } from "@/lib/aqi/theme";
import {
  PlotPoint,
  getPostureTextClass,
  getSafetyPostureLabel,
} from "@/lib/charts/diurnal-geometry";

/** Props for the interactive diurnal exposure tooltip popover / inline readout card. */
export interface HourlyTooltipCardProps {
  activeCoord: PlotPoint | null;
  chartWidth: number;
}

/**
 * Floating tooltip (desktop) and inline docked card (mobile) showing PM2.5, PM10,
 * NAQI category badge, safety posture, and hourly rate of change.
 */
export function HourlyTooltipCard({ activeCoord, chartWidth }: HourlyTooltipCardProps) {
  const activeTheme = activeCoord ? getNaqiTheme(activeCoord.category) : null;
  const ActiveIcon = activeTheme?.icon;
  const activeLeftPct = activeCoord ? (activeCoord.x / chartWidth) * 100 : 50;
  const alignRight = activeLeftPct > 56;
  const clampedAnchorPct = Math.min(94, Math.max(6, activeLeftPct));

  return (
    <AnimatePresence>
      {activeCoord && activeTheme && ActiveIcon && (
        <div
          data-testid="chart-floating-tooltip"
          style={{
            left: `${clampedAnchorPct}%`,
            top: "8px",
            transform: alignRight ? "translateX(calc(-100% - 10px))" : "translateX(10px)",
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
              <span className={`font-semibold ${getPostureTextClass(activeCoord.naqi)}`}>
                {getSafetyPostureLabel(activeCoord.naqi)}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded bg-subtle px-2 py-1.5">
                <span className="text-xs text-ink-muted block">PM2.5</span>
                <span className="font-mono tabular-nums font-bold text-ink">
                  {activeCoord.pm25.toFixed(1)} µg/m³
                </span>
              </div>
              <div className="rounded bg-subtle px-2 py-1.5">
                <span className="text-xs text-ink-muted block">PM10</span>
                <span className="font-mono tabular-nums font-bold text-ink">
                  {activeCoord.pm10 !== null ? `${activeCoord.pm10.toFixed(1)} µg/m³` : "—"}
                </span>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${activeTheme.badgeBg}`}
              >
                <ActiveIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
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
  );
}
