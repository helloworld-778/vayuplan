"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Clock, Home, TrainFront } from "lucide-react";

export type AnalyticalTabKey = "routine" | "commute" | "indoor";

/** Props for the 3 prioritized quick-jump metric cards inside Today's Smart Brief. */
export interface BriefImpactCardsProps {
  outdoorImpactMetric: string;
  outdoorDetail: string;
  transitImpactMetric: string;
  transitDetail: string;
  indoorImpactMetric: string;
  indoorDetail: string;
  onJumpToTab: (tab: AnalyticalTabKey) => void;
}

/**
 * Three actionable summary jump cards connecting high-level daily briefing metrics
 * directly to the Daily Routine, Commute Optimizer, and Indoor Action Lab tabs.
 */
export function BriefImpactCards({
  outdoorImpactMetric,
  outdoorDetail,
  transitImpactMetric,
  transitDetail,
  indoorImpactMetric,
  indoorDetail,
  onJumpToTab,
}: BriefImpactCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={() => onJumpToTab("routine")}
        className="min-w-0 text-left rounded-lg border border-control bg-subtle hover:bg-accent-wash hover:border-accent hover:-translate-y-0.5 hover:shadow-level-2 p-3.5 min-h-11 transition-all duration-150 flex flex-col justify-between gap-2 group"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted group-hover:text-accent">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Best Outdoor Window</span>
          </span>
          <ArrowUpRight
            className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent shrink-0"
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="font-mono tabular-nums text-base font-bold text-ink">
            {outdoorImpactMetric}
          </div>
          <div className="text-xs tabular-nums text-ink-secondary mt-0.5 leading-snug">
            {outdoorDetail}
          </div>
        </div>
      </motion.button>

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={() => onJumpToTab("commute")}
        className="min-w-0 text-left rounded-lg border border-control bg-subtle hover:bg-accent-wash hover:border-accent hover:-translate-y-0.5 hover:shadow-level-2 p-3.5 min-h-11 transition-all duration-150 flex flex-col justify-between gap-2 group"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted group-hover:text-accent">
            <TrainFront className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Best Transit Switch</span>
          </span>
          <ArrowUpRight
            className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent shrink-0"
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="font-mono tabular-nums text-base font-bold text-success">
            {transitImpactMetric}
          </div>
          <div className="text-xs tabular-nums text-ink-secondary mt-0.5 leading-snug">
            {transitDetail}
          </div>
        </div>
      </motion.button>

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={() => onJumpToTab("indoor")}
        className="min-w-0 text-left rounded-lg border border-control bg-subtle hover:bg-accent-wash hover:border-accent hover:-translate-y-0.5 hover:shadow-level-2 p-3.5 min-h-11 transition-all duration-150 flex flex-col justify-between gap-2 group"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted group-hover:text-accent">
            <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Indoor Ventilation Directive</span>
          </span>
          <ArrowUpRight
            className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent shrink-0"
            aria-hidden="true"
          />
        </div>
        <div>
          <div className="font-display text-base font-bold text-ink">{indoorImpactMetric}</div>
          <div className="text-xs tabular-nums text-ink-secondary mt-0.5 leading-snug">
            {indoorDetail}
          </div>
        </div>
      </motion.button>
    </div>
  );
}
