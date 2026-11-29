"use client";

import React from "react";
import { motion } from "framer-motion";
import { NaqiCategory } from "@/types/air-quality";
import { getNaqiTheme } from "@/lib/aqi/theme";

/** Computed simulated indoor metrics for live envelope and purifier controls. */
export interface IndoorSimulationMetrics {
  simulatedPm25: number;
  simulatedNaqi: number;
  simulatedCategory: NaqiCategory;
  deltaPm25: number;
  reductionPercent: number;
}

/** Props for the live projected indoor PM2.5/NAQI meter bar. */
export interface ProjectedIndoorBarProps {
  simMetrics: IndoorSimulationMetrics;
}

/**
 * Renders the animated projected indoor PM2.5, NAQI category badge, baseline delta,
 * and scale bar inside the indoor envelope simulator.
 */
export function ProjectedIndoorBar({ simMetrics }: ProjectedIndoorBarProps) {
  const simTheme = getNaqiTheme(simMetrics.simulatedCategory);
  const SimIcon = simTheme.icon;
  const simBarRatio = Math.min(1, Math.max(0.03, simMetrics.simulatedNaqi / 500));

  return (
    <div className="rounded-lg bg-subtle p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">Projected Indoor:</span>
          <span
            data-testid="simulated-indoor-pm25"
            className="font-mono tabular-nums text-sm font-bold text-ink"
          >
            {simMetrics.simulatedPm25} µg/m³
          </span>
          <span
            data-testid="simulated-indoor-naqi"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${simTheme.badgeBg}`}
          >
            <SimIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              NAQI {simMetrics.simulatedNaqi} · {simMetrics.simulatedCategory}
            </span>
          </span>
        </div>

        <span
          className={`font-mono tabular-nums font-semibold ${
            simMetrics.deltaPm25 < 0
              ? "text-success"
              : simMetrics.deltaPm25 > 0
                ? "text-danger"
                : "text-ink-muted"
          }`}
        >
          {simMetrics.reductionPercent > 0
            ? `-${simMetrics.reductionPercent}% vs baseline (${simMetrics.deltaPm25} µg/m³)`
            : simMetrics.reductionPercent < 0
              ? `+${Math.abs(simMetrics.reductionPercent)}% vs baseline (+${simMetrics.deltaPm25} µg/m³)`
              : "Matches baseline"}
        </span>
      </div>

      <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
        <motion.div
          initial={false}
          animate={{ scaleX: simBarRatio }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          style={{
            transformOrigin: "left",
            backgroundColor: simTheme.accentColor,
          }}
          className="h-full rounded-full"
        />
      </div>
    </div>
  );
}
