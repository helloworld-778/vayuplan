"use client";

import React from "react";
import { motion } from "framer-motion";
import { AirQualitySnapshot, PollutantReadings } from "@/types/air-quality";
import { NAQI_THEMES } from "@/lib/aqi/theme";

interface PollutantMeta {
  key: keyof PollutantReadings;
  label: string;
  unit: string;
  limit: number;
}

const POLLUTANTS: PollutantMeta[] = [
  { key: "pm25", label: "PM2.5", unit: "µg/m³", limit: 60 },
  { key: "pm10", label: "PM10", unit: "µg/m³", limit: 100 },
  { key: "no2", label: "NO₂", unit: "µg/m³", limit: 80 },
  { key: "o3", label: "O₃", unit: "µg/m³", limit: 100 },
  { key: "co", label: "CO", unit: "µg/m³", limit: 2000 },
  { key: "so2", label: "SO₂", unit: "µg/m³", limit: 80 },
];

/** Props for the 6-pollutant hairline telemetry grid inside `TelemetryHero`. */
export interface PollutantMatrixProps {
  snapshot: AirQualitySnapshot;
}

/**
 * Six-cell CPCB pollutant readout displaying live station vs CAMS provenance tags,
 * dominant lead indicator, concentration values, and safe-limit progress meters.
 */
export function PollutantMatrix({ snapshot }: PollutantMatrixProps) {
  return (
    <div className="relative bg-border-dark gap-px grid grid-cols-2 sm:grid-cols-3">
      {POLLUTANTS.map((p) => {
        const val = snapshot.pollutants[p.key];
        const isDominant = snapshot.dominantPollutant === p.key;
        const ratio =
          val !== null && val !== undefined ? Math.min(1, Math.max(0, val / p.limit)) : 0;
        const overLimit = val !== null && val !== undefined && val > p.limit;

        return (
          <div key={p.key} className="min-w-0 p-4 bg-obsidian-elevated">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-xs font-semibold text-ink-on-dark truncate">{p.label}</span>
                {snapshot.pollutantSources?.[p.key] === "ground_station" ? (
                  <span className="shrink-0 text-xs font-mono uppercase px-1 py-0.2 rounded bg-obsidian text-accent-on-dark font-medium">
                    Station
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-mono uppercase px-1 py-0.2 rounded bg-obsidian text-ink-on-dark-muted font-medium">
                    Model
                  </span>
                )}
              </div>
              {isDominant && (
                <span className="shrink-0 inline-flex items-center text-xs px-1.5 py-0.5 rounded bg-accent-on-dark text-obsidian font-semibold">
                  Lead
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-1 min-w-0">
              <span className="text-lg font-bold font-mono tabular-nums text-ink-on-dark">
                {val !== null && val !== undefined ? val.toFixed(1) : "—"}
              </span>
              <span className="text-xs text-ink-on-dark-muted font-mono">{p.unit}</span>
            </div>

            <div className="mt-2.5 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-obsidian overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: ratio }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    transformOrigin: "left",
                    backgroundColor: overLimit
                      ? NAQI_THEMES["Very Poor"].darkAccentColor
                      : undefined,
                  }}
                  className={`h-full rounded-full ${overLimit ? "" : "bg-accent-on-dark"}`}
                />
              </div>
              <div className="text-xs font-mono tabular-nums text-ink-on-dark-muted">
                Limit {p.limit} {p.unit}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
