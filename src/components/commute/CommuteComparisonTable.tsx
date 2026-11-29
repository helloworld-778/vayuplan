"use client";

import React from "react";
import { motion } from "framer-motion";
import { CommuteMode } from "@/types/air-quality";
import { ModeEvaluation } from "@/lib/calculators/commute-impact";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";

/** Props for the 6-mode Indian urban transit interactive comparison ledger. */
export interface CommuteComparisonTableProps {
  modes: ModeEvaluation[];
  roundTripKm: number;
  outdoorPm25: number;
  currentCommuteMode: CommuteMode;
  recommendedMode?: CommuteMode;
  selectedMode: CommuteMode | null;
  onSelectMode: (mode: CommuteMode) => void;
}

/**
 * Interactive 6-mode Indian transit comparison table featuring a live comparison
 * preview bar and sticky left column across mobile horizontal scrollports.
 */
export function CommuteComparisonTable({
  modes,
  roundTripKm,
  outdoorPm25,
  currentCommuteMode,
  recommendedMode,
  selectedMode,
  onSelectMode,
}: CommuteComparisonTableProps) {
  const currentModeMetric = modes.find((m) => m.mode === currentCommuteMode) ?? modes[0];
  const activePreviewMode =
    modes.find((m) => m.mode === selectedMode) ??
    modes.find((m) => m.mode === recommendedMode) ??
    currentModeMetric;

  const maxModePm25 = Math.max(1, ...modes.map((m) => m.inhaledPm25Ug));
  const previewDoseDeltaPct =
    activePreviewMode && currentModeMetric && currentModeMetric.inhaledPm25Ug > 0
      ? Math.round(
          ((activePreviewMode.inhaledPm25Ug - currentModeMetric.inhaledPm25Ug) /
            currentModeMetric.inhaledPm25Ug) *
            100
        )
      : 0;

  return (
    <div className="bg-surface border border-subtle rounded-xl overflow-hidden elevation-1">
      <div className="p-5 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">
            Indian Urban Transit Modes Compared
          </h3>
          <p className="text-xs text-ink-muted mt-0.5 font-mono tabular-nums">
            Round-trip: {roundTripKm} km · Ambient PM2.5: {outdoorPm25.toFixed(1)} µg/m³ · Click any
            row to compare
          </p>
        </div>
        <span className="sm:hidden text-xs text-ink-muted">Scroll table right →</span>
      </div>

      {activePreviewMode && currentModeMetric && (
        <div
          data-testid="commute-mode-preview"
          className="px-5 py-3.5 border-b border-subtle bg-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <EnvironmentalBadgeIcon
              kind={activePreviewMode.mode}
              tone={activePreviewMode.monthlyCo2SavedKg > 0 ? "success" : "accent"}
              size="sm"
            />
            <div className="min-w-0">
              <div className="font-semibold text-ink truncate">
                Comparing {activePreviewMode.label} vs. {currentModeMetric.label}
              </div>
              <div className="text-ink-secondary font-mono tabular-nums mt-0.5">
                Inhaled PM2.5:{" "}
                <strong className="text-ink">
                  {activePreviewMode.inhaledPm25Ug.toFixed(1)} µg
                </strong>{" "}
                (
                <span
                  className={
                    previewDoseDeltaPct < 0
                      ? "text-success font-semibold"
                      : previewDoseDeltaPct > 0
                        ? "text-danger font-semibold"
                        : "text-ink-muted"
                  }
                >
                  {previewDoseDeltaPct > 0 ? "+" : ""}
                  {previewDoseDeltaPct}%
                </span>
                ) · Monthly CO₂:{" "}
                <strong
                  className={
                    activePreviewMode.monthlyCo2SavedKg >= 0 ? "text-success" : "text-danger"
                  }
                >
                  {activePreviewMode.monthlyCo2SavedKg > 0 ? "+" : ""}
                  {activePreviewMode.monthlyCo2SavedKg} kg
                </strong>
              </div>
            </div>
          </div>

          <div className="w-full sm:w-44 shrink-0 space-y-1">
            <div className="flex items-center justify-between font-mono tabular-nums text-xs text-ink-muted">
              <span>Relative Dose</span>
              <span>{Math.round((activePreviewMode.inhaledPm25Ug / maxModePm25) * 100)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
              <motion.div
                initial={false}
                animate={{
                  scaleX: Math.min(
                    1,
                    Math.max(0.04, activePreviewMode.inhaledPm25Ug / maxModePm25)
                  ),
                }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: "left" }}
                className={`h-full rounded-full ${
                  previewDoseDeltaPct <= 0 ? "bg-success" : "bg-danger-icon"
                }`}
              />
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left min-w-155">
          <caption className="sr-only">
            Comparison of 6 Indian urban commute modes across travel time, inhaled PM2.5 dose, daily
            CO2, and monthly CO2 delta
          </caption>
          <thead className="bg-subtle border-b border-subtle text-ink-muted font-semibold">
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 bg-subtle py-3 px-4 border-r border-subtle"
              >
                Transit Mode
              </th>
              <th scope="col" className="py-3 px-3">
                Round-Trip Time
              </th>
              <th scope="col" className="py-3 px-3">
                Inhaled PM2.5
              </th>
              <th scope="col" className="py-3 px-3">
                Daily CO₂
              </th>
              <th scope="col" className="py-3 px-3">
                Monthly CO₂ Delta
              </th>
              <th scope="col" className="py-3 px-4">
                Health &amp; Emission Guidance
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {modes.map((m) => {
              const isCurrent = m.mode === currentCommuteMode;
              const isAlternative = m.mode === recommendedMode;
              const isPreviewSelected = activePreviewMode?.mode === m.mode;
              const rowBgClass = isPreviewSelected
                ? "bg-accent-wash"
                : isAlternative
                  ? "bg-success-surface"
                  : isCurrent
                    ? "bg-canvas"
                    : "bg-surface";

              return (
                <tr
                  key={m.mode}
                  onClick={() => onSelectMode(m.mode)}
                  className={`cursor-pointer transition-colors ${
                    isPreviewSelected
                      ? "bg-accent-wash"
                      : isAlternative
                        ? "bg-success-surface"
                        : isCurrent
                          ? "bg-canvas"
                          : "hover:bg-canvas"
                  }`}
                >
                  <td
                    className={`sticky left-0 z-10 py-2 px-4 font-semibold text-ink border-r border-subtle ${rowBgClass}`}
                  >
                    <button
                      type="button"
                      aria-pressed={isPreviewSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMode(m.mode);
                      }}
                      className="w-full min-h-11 flex items-center gap-2 text-left rounded-md focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <EnvironmentalBadgeIcon
                        kind={m.mode}
                        tone={isPreviewSelected ? "accent" : "default"}
                        size="xs"
                      />
                      <span>{m.label}</span>
                      {isCurrent && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-obsidian text-ink-on-dark font-semibold">
                          CURRENT
                        </span>
                      )}
                      {isAlternative && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-success text-white font-semibold">
                          PICK
                        </span>
                      )}
                    </button>
                  </td>

                  <td className="py-3 px-3 font-mono tabular-nums text-ink-secondary">
                    {m.roundTripMinutes} min
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums font-semibold text-ink">
                    {m.inhaledPm25Ug.toFixed(1)} µg
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-ink-secondary">
                    {m.dailyCo2Grams.toFixed(0)} g
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                    {m.monthlyCo2SavedKg > 0 ? (
                      <span className="text-success">+{m.monthlyCo2SavedKg} kg</span>
                    ) : m.monthlyCo2SavedKg < 0 ? (
                      <span className="text-danger">{m.monthlyCo2SavedKg} kg</span>
                    ) : (
                      <span className="text-ink-muted">0 kg</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-ink-secondary max-w-xs">
                    <p className="leading-relaxed">{m.healthAdvisory}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
