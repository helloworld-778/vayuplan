"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Database, Radio } from "lucide-react";
import { AirQualitySnapshot } from "@/types/air-quality";
import { formatIstTime } from "@/lib/aqi/theme";

/** Props for the obsidian sounding card station provenance footer and assistant handoff CTA. */
export interface SoundingCardFooterProps {
  snapshot: AirQualitySnapshot;
  presetId: string;
  locationName: string;
}

/**
 * Station provenance status (live CPCB, CAMS fallback, or delayed >2h) paired with
 * a preset-preserving link into `/assistant`.
 */
export function SoundingCardFooter({ snapshot, presetId, locationName }: SoundingCardFooterProps) {
  return (
    <div className="pt-3 border-t border-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5 text-xs text-ink-on-dark-muted">
        <div className="inline-flex items-center gap-1.5 font-medium text-ink-on-dark">
          {snapshot.isDataDelayed ? (
            <span className="inline-flex items-center gap-1 text-xs uppercase font-mono px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-600/40 text-amber-300">
              Delayed (&gt;2h)
            </span>
          ) : snapshot.isFallback ? (
            <Database className="w-3.5 h-3.5 text-accent-on-dark" aria-hidden="true" />
          ) : (
            <Radio className="w-3.5 h-3.5 text-accent-on-dark" aria-hidden="true" />
          )}
          <span className="truncate max-w-57.5">{snapshot.stationName}</span>
        </div>
        <div className="font-mono tabular-nums">
          {formatIstTime(snapshot.stationObservedAt || snapshot.fetchedAt)} IST
        </div>
      </div>

      <Link
        href={`/assistant?preset=${presetId}`}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-11 rounded-lg bg-accent-on-dark hover:bg-surface active:scale-[0.98] text-obsidian text-xs sm:text-sm font-semibold transition-all shrink-0"
      >
        <span>Open {locationName} in Assistant</span>
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
