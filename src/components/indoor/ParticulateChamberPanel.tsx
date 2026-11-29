"use client";

import React from "react";
import { WindowsState } from "@/types/air-quality";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";
import { ParticulateCanvas } from "@/components/ParticulateCanvas";
import { Check, RotateCcw } from "lucide-react";
import {
  IndoorSimulationMetrics,
  ProjectedIndoorBar,
} from "@/components/indoor/ProjectedIndoorBar";

export type { IndoorSimulationMetrics };

/** Props for the interactive outdoor-vs-indoor envelope particulate clearing chamber. */
export interface ParticulateChamberPanelProps {
  outdoorPm25: number;
  baselineIndoorPm25: number;
  profileWindowsState: WindowsState;
  simWindows: WindowsState;
  simPurifier: boolean;
  simIncense: boolean;
  hasSimChanges: boolean;
  simMetrics: IndoorSimulationMetrics;
  onToggleSealedWindows: () => void;
  onTogglePurifier: () => void;
  onToggleIncense: () => void;
  onReset: () => void;
  onApply?: () => void;
}

/**
 * Interactive indoor envelope simulator with synchronized live PM2.5 particulate
 * canvases, sealing/HEPA/combustion toggles, and an animated NAQI meter bar.
 */
export function ParticulateChamberPanel({
  outdoorPm25,
  baselineIndoorPm25,
  simWindows,
  simPurifier,
  simIncense,
  hasSimChanges,
  simMetrics,
  onToggleSealedWindows,
  onTogglePurifier,
  onToggleIncense,
  onReset,
  onApply,
}: ParticulateChamberPanelProps) {
  return (
    <section className="bg-surface border border-subtle rounded-xl elevation-1 overflow-hidden">
      <div className="px-5 py-4 border-b border-subtle flex flex-wrap items-center justify-between gap-2 bg-canvas">
        <h3 className="font-display text-base font-semibold text-balance text-ink">
          Interactive Indoor Envelope Simulator
        </h3>
        <span className="text-xs text-ink-muted font-mono tabular-nums">
          Baseline indoor PM2.5: {baselineIndoorPm25} µg/m³
        </span>
      </div>

      <div data-testid="indoor-whatif-simulator" className="space-y-4">
        <div className="px-4 sm:px-5 pt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-muted">
            Toggle sealing, HEPA filtration, or indoor smoke sources to recalculate projected indoor
            PM2.5 live.
          </p>

          {hasSimChanges && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-11 rounded-lg border border-control bg-surface text-xs font-semibold text-ink-secondary hover:text-ink transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Simulation</span>
              </button>

              {onApply && (
                <button
                  type="button"
                  onClick={onApply}
                  className="inline-flex items-center gap-1.5 px-4 min-h-11 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Apply to Profile</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Dual Particulate Chamber */}
        <div className="grid grid-cols-1 sm:grid-cols-2 bg-border-subtle gap-px border-y border-subtle">
          <div className="relative h-20 bg-subtle overflow-hidden p-3 flex flex-col justify-between">
            <ParticulateCanvas
              pm25={outdoorPm25}
              variant="chamber"
              label="Ambient Outdoor Chamber"
            />
            <div className="relative z-10 flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Outdoor Atmosphere</span>
              <span className="font-mono tabular-nums text-xs font-bold text-ink bg-surface/85 px-1.5 py-0.5 rounded">
                {outdoorPm25} µg/m³
              </span>
            </div>
            <div className="relative z-10 text-xs text-ink-muted">
              Unfiltered baseline particulate field
            </div>
          </div>

          <div className="relative h-20 bg-canvas overflow-hidden p-3 flex flex-col justify-between">
            <ParticulateCanvas
              pm25={simMetrics.simulatedPm25}
              variant="chamber"
              label="Simulated Indoor Clearing Chamber"
            />
            <div className="relative z-10 flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Indoor Clearing Chamber</span>
              <span className="font-mono tabular-nums text-xs font-bold text-ink bg-surface/85 px-1.5 py-0.5 rounded">
                {simMetrics.simulatedPm25} µg/m³
              </span>
            </div>
            <div className="relative z-10 text-xs text-ink-muted flex items-center justify-between">
              <span>{simPurifier ? "HEPA capture active (-65%)" : "Passive envelope"}</span>
              {simMetrics.reductionPercent > 0 && (
                <span className="text-success font-semibold font-mono text-xs">
                  -{simMetrics.reductionPercent}% PM2.5
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              aria-pressed={simWindows === "sealed"}
              onClick={onToggleSealedWindows}
              className={`min-h-11 p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                simWindows === "sealed"
                  ? "bg-accent-wash border-accent text-ink"
                  : "bg-canvas border-control text-ink-secondary hover:border-accent"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind={simWindows === "sealed" ? "windows_sealed" : "windows_open"}
                tone={simWindows === "sealed" ? "accent" : "default"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">Seal All Windows</div>
                <div className="text-xs text-ink-muted capitalize">{simWindows} envelope</div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={simPurifier}
              onClick={onTogglePurifier}
              className={`min-h-11 p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                simPurifier
                  ? "bg-success-surface border-success text-ink"
                  : "bg-canvas border-control text-ink-secondary hover:border-accent"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind="purifier"
                tone={simPurifier ? "success" : "default"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">HEPA Air Purifier</div>
                <div className="text-xs text-ink-muted">
                  {simPurifier ? "Active (-65% PM2.5)" : "Off (0% capture)"}
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={!simIncense}
              onClick={onToggleIncense}
              className={`min-h-11 p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                !simIncense
                  ? "bg-accent-wash border-accent text-ink"
                  : "bg-warning-surface border-warning text-warning"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind="incense"
                tone={!simIncense ? "default" : "warning"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">Stop Incense / Coils</div>
                <div className="text-xs text-ink-muted">
                  {simIncense ? "Active (+45 µg/m³ load)" : "Zero indoor plume"}
                </div>
              </div>
            </button>
          </div>

          <ProjectedIndoorBar simMetrics={simMetrics} />
        </div>
      </div>
    </section>
  );
}
