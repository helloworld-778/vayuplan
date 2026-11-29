"use client";

import React from "react";
import { Home, Info } from "lucide-react";
import { AirQualitySnapshot, WindowsState } from "@/types/air-quality";
import { IndoorAirAnalysis } from "@/lib/calculators/indoor-air";
import { getNaqiTheme } from "@/lib/aqi/theme";

/** Props for the side-by-side Ambient Outdoor vs Estimated Indoor comparison ledger. */
export interface OutdoorIndoorLedgerProps {
  snapshot: AirQualitySnapshot;
  outdoorPm25: number;
  windowsState: WindowsState;
  indoorAir: IndoorAirAnalysis;
}

/**
 * Symmetrical two-column card contrasting live ambient outdoor readings against
 * infiltration-modeled indoor microenvironment particulate exposure.
 */
export function OutdoorIndoorLedger({
  snapshot,
  outdoorPm25,
  windowsState,
  indoorAir,
}: OutdoorIndoorLedgerProps) {
  const indoorTheme = getNaqiTheme(indoorAir.estimatedIndoorCategory);
  const outdoorTheme = getNaqiTheme(snapshot.category);
  const IndoorIcon = indoorTheme.icon;
  const OutdoorIcon = outdoorTheme.icon;

  return (
    <div className="rounded-xl border border-subtle bg-border-subtle gap-px grid grid-cols-1 md:grid-cols-2 overflow-hidden elevation-1">
      <div className="bg-surface p-5 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
            <span className="font-semibold text-ink">Ambient Outdoor Atmosphere</span>
            <span className="font-medium text-ink-muted">{snapshot.location.name}</span>
          </div>

          <div className="flex items-baseline gap-3 my-2">
            <span className="font-display text-4xl font-bold tabular-nums text-ink">
              {snapshot.naqi}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded border font-semibold ${outdoorTheme.badgeBg}`}
            >
              <OutdoorIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{snapshot.category}</span>
            </span>
          </div>
        </div>

        <div className="text-xs text-ink-muted flex items-center justify-between pt-3 border-t border-subtle">
          <span>
            PM2.5: <strong className="font-mono tabular-nums text-ink">{outdoorPm25} µg/m³</strong>
          </span>
          <span>
            Dominant:{" "}
            <strong className="font-mono uppercase text-ink">{snapshot.dominantPollutant}</strong>
          </span>
        </div>
      </div>

      <div className="bg-surface p-5 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
            <span className="font-semibold text-ink flex items-center gap-1.5">
              <Home className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
              <span>Estimated Indoor Microenvironment</span>
            </span>
            <span className="text-xs text-ink-muted font-medium">Envelope Physics</span>
          </div>

          <div className="flex items-baseline gap-3 my-2">
            <span className="font-display text-4xl font-bold tabular-nums text-ink">
              {indoorAir.estimatedIndoorNaqi}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded border font-semibold ${indoorTheme.badgeBg}`}
            >
              <IndoorIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{indoorAir.estimatedIndoorCategory}</span>
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-subtle">
          <div className="text-xs text-ink-muted flex items-center justify-between">
            <span>
              Indoor PM2.5:{" "}
              <strong className="font-mono tabular-nums text-ink">
                {Math.round(indoorAir.estimatedIndoorPm25)} µg/m³
              </strong>
              {indoorAir.estimatedRangeUgM3 && (
                <span className="font-mono text-ink-muted ml-1.5 text-xs">
                  ({indoorAir.estimatedRangeUgM3.low}–{indoorAir.estimatedRangeUgM3.high} µg/m³)
                </span>
              )}
            </span>
            <span>
              Envelope: <strong className="capitalize text-ink">{windowsState}</strong>
            </span>
          </div>

          <div className="text-xs text-ink-muted flex items-center justify-between gap-1.5 bg-subtle px-2.5 py-2 rounded-md">
            <div className="flex items-start gap-1.5 min-w-0">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug text-pretty">
                Modeled Estimate (±25%) based on building envelope infiltration physics.
              </span>
            </div>
            {indoorAir.estimatedRangeUgM3 && (
              <span className="shrink-0 font-mono text-xs font-medium text-ink bg-surface border border-subtle px-1.5 py-0.5 rounded">
                ±25%
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
