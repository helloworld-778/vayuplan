"use client";

import React from "react";
import { AlertCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { getNaqiTheme } from "@/lib/aqi/theme";
import { DaypartName, DaypartSummary, SafetyStatus } from "@/lib/calculators/exposure-windows";
import {
  EnvironmentalBadgeIcon,
  type EnvironmentalObjectKind,
} from "@/components/EnvironmentalBadgeIcon";

const DAYPART_BADGE_KIND: Record<DaypartName, EnvironmentalObjectKind> = {
  morning: "morning",
  afternoon: "afternoon",
  evening: "evening",
  night: "sanctuary",
};

const DAYPART_STATUS_CHIP: Record<SafetyStatus, string> = {
  safe: "Safe for outdoor errands",
  caution: "Limit intense activity",
  avoid_outdoors: "Avoid outdoors · N95",
};

/** Props for the 4-block morning/afternoon/evening/night air safety ledger. */
export interface DaypartPostureGridProps {
  dayparts: Record<DaypartName, DaypartSummary>;
}

/**
 * Displays diurnal peak NAQI, category badge, safety threshold gauge, and
 * persona-calibrated respiratory advisory across all four dayparts.
 */
export function DaypartPostureGrid({ dayparts }: DaypartPostureGridProps) {
  return (
    <div className="bg-surface border border-subtle rounded-xl elevation-1 overflow-hidden">
      <div className="px-5 py-4 border-b border-subtle">
        <h3 className="font-display text-base font-semibold text-balance text-ink">
          Diurnal Daypart Safety Posture
        </h3>
        <p className="text-xs text-ink-muted mt-0.5 text-pretty">
          Wear a fitted N95 above NAQI 200 and shift intense exertion into lower-particulate
          windows.
        </p>
      </div>

      <div className="bg-border-subtle gap-px grid grid-cols-2 lg:grid-cols-4 border-t border-subtle">
        {(["morning", "afternoon", "evening", "night"] as const).map((dpKey) => {
          const dp = dayparts[dpKey];
          const dpTheme = getNaqiTheme(dp.dominantCategory);
          const isAvoid = dp.safetyStatus === "avoid_outdoors";
          const isSafe = dp.safetyStatus === "safe";
          const barPct = Math.min(100, Math.max(4, (dp.maxNaqi / 500) * 100));

          return (
            <div
              key={dpKey}
              className="p-4 text-xs flex flex-col justify-between gap-3 bg-surface hover:bg-canvas transition-colors min-w-0"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <EnvironmentalBadgeIcon
                      kind={DAYPART_BADGE_KIND[dpKey]}
                      tone={isSafe ? "success" : isAvoid ? "danger" : "warning"}
                      size="xs"
                    />
                    <span className="font-semibold text-ink text-sm">{dp.label}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-ink-muted">
                    {dp.hoursRange}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-2.5">
                  <span className="font-display text-xl font-bold tabular-nums text-ink">
                    {dp.maxNaqi}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-xs font-semibold ${dpTheme.badgeBg}`}
                  >
                    {dp.dominantCategory}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                  <div
                    style={{ width: `${barPct}%`, backgroundColor: dpTheme.accentColor }}
                    className="h-full rounded-full"
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-subtle flex items-center gap-1.5 font-semibold text-xs">
                {isSafe ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
                    <span className="text-success">{DAYPART_STATUS_CHIP[dp.safetyStatus]}</span>
                  </>
                ) : isAvoid ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-danger shrink-0" aria-hidden="true" />
                    <span className="text-danger">{DAYPART_STATUS_CHIP[dp.safetyStatus]}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
                    <span className="text-warning">{DAYPART_STATUS_CHIP[dp.safetyStatus]}</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
