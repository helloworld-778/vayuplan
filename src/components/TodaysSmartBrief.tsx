"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Cpu, MessageSquare, AlertCircle, RefreshCw } from "lucide-react";
import { AirQualitySnapshot, AssistantPlanResponse, HouseholdProfile } from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { AnalyticalTabKey, BriefImpactCards } from "@/components/brief/BriefImpactCards";

export type { AnalyticalTabKey };

/** Props for the prioritized Today's Smart Brief executive synthesis section. */
export interface TodaysSmartBriefProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  plan: AssistantPlanResponse | null;
  analytics: ComputedAnalytics | null;
  isPlanLoading: boolean;
  planError?: string | null;
  onRetryPlan?: () => void;
  onJumpToTab: (tab: AnalyticalTabKey) => void;
  onAskCopilot: (prompt: string) => void;
}

function conciseSummary(raw: string): string {
  const sentences = raw
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
  if (sentences.length <= 3) return raw.trim();
  return sentences.slice(0, 3).join(" ");
}

/**
 * Displays the AI-synthesized or fallback executive brief, transparent engine provenance badge,
 * direct Copilot drill-in trigger, and 3 prioritized exposure/commute/indoor jump cards.
 */
export function TodaysSmartBrief({
  snapshot,
  profile,
  plan,
  analytics,
  isPlanLoading,
  planError = null,
  onRetryPlan,
  onJumpToTab,
  onAskCopilot,
}: TodaysSmartBriefProps) {
  if (isPlanLoading && !plan) {
    return (
      <section
        aria-label="Today's Smart Brief loading"
        className="bg-surface border border-subtle rounded-xl overflow-hidden elevation-1 animate-pulse"
      >
        <div className="h-0.5 bg-accent/40" />
        <div className="p-6 space-y-4">
          <div className="h-5 w-40 bg-subtle rounded" />
          <div className="h-4 w-full bg-subtle rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="h-20 bg-subtle rounded-lg" />
            <div className="h-20 bg-subtle rounded-lg" />
            <div className="h-20 bg-subtle rounded-lg" />
          </div>
        </div>
      </section>
    );
  }

  if (planError && !plan) {
    return (
      <section
        aria-label="Today's Smart Brief error"
        role="alert"
        className="bg-surface border border-danger rounded-xl p-6 elevation-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-danger"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-danger-icon shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Smart Brief Unavailable
            </h2>
            <p className="mt-1 text-xs text-danger leading-relaxed">{planError}</p>
          </div>
        </div>
        {onRetryPlan && (
          <button
            type="button"
            onClick={onRetryPlan}
            className="w-fit inline-flex items-center gap-1.5 px-4 min-h-11 rounded-lg bg-danger-surface border border-danger hover:border-obsidian text-danger text-xs font-semibold transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Plan Synthesis</span>
          </button>
        )}
      </section>
    );
  }

  if (!plan || !analytics) {
    return (
      <section
        aria-label="Today's Smart Brief"
        className="bg-surface border border-subtle rounded-xl p-6 elevation-1 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted"
      >
        <p>Smart brief unavailable. Refresh telemetry or retry plan calculation.</p>
        {onRetryPlan && (
          <button
            type="button"
            onClick={onRetryPlan}
            className="w-fit inline-flex items-center gap-1.5 px-4 min-h-11 rounded-lg border border-control bg-surface text-ink text-xs font-semibold hover:border-accent transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Generate Brief</span>
          </button>
        )}
      </section>
    );
  }

  const isAi = plan.mode === "ai";
  const { exposureWindows, commuteImpact, indoorAir } = analytics;

  const outdoorImpactMetric = `-${exposureWindows.pm25ReductionPercent}% PM2.5`;
  const outdoorDetail = exposureWindows.bestOutdoorWindow
    ? `${exposureWindows.bestOutdoorWindow.startHour
        .toString()
        .padStart(2, "0")}:00–${exposureWindows.bestOutdoorWindow.endHour
        .toString()
        .padStart(2, "0")}:00 IST window`
    : "Minimize peak outdoor hours";

  const transitImpactMetric = commuteImpact.recommendedAlternative
    ? `${commuteImpact.recommendedAlternative.monthlyCo2SavedKg >= 0 ? "+" : ""}${
        commuteImpact.recommendedAlternative.monthlyCo2SavedKg
      } kg CO₂/mo`
    : profile.currentCommuteMode === "work_from_home"
      ? "0 g Transit CO₂"
      : `-${commuteImpact.maskUpgradeImpact.percentSaved}% Dose`;

  const transitDetail = commuteImpact.recommendedAlternative
    ? `Shift to ${commuteImpact.recommendedAlternative.label} (${commuteImpact.recommendedAlternative.deltaInhaledPm25Percent}% dose)`
    : profile.currentCommuteMode === "work_from_home"
      ? "Remote work active today"
      : "Upgrading to fitted N95";

  const indoorImpactMetric =
    indoorAir.ventilationDirective === "OPEN_WINDOWS"
      ? "Open Windows"
      : indoorAir.ventilationDirective === "BRIEF_VENTILATION"
        ? "Brief 15m Airing"
        : "Seal Windows";

  const handleAskAboutBrief = () => {
    const cleanPersona = profile.persona.replaceAll("_", " ");
    onAskCopilot(
      `Walk me through the top actions in today's brief for ${snapshot.location.name} (NAQI ${snapshot.naqi}) given my ${cleanPersona} schedule.`
    );
  };

  return (
    <section
      aria-label="Today's Smart Brief"
      className="bg-surface border border-subtle rounded-xl elevation-1 overflow-hidden"
    >
      <div aria-hidden="true" className="h-0.5 bg-accent" />

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold tracking-tight text-balance text-ink">
              Today&apos;s Smart Brief
            </h2>

            {isAi ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-accent-wash text-accent border border-accent-border text-xs font-semibold">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-60" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
                </span>
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Gemini AI</span>
              </span>
            ) : (
              <span
                data-fallback-reason={plan.fallbackReason}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-subtle text-ink-secondary border border-subtle text-xs font-semibold"
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Deterministic Physics Fallback</span>
                <span className="sr-only">
                  {" "}
                  — Rule-based backup guidance active while live Gemini synthesis is unavailable
                  {plan.fallbackReason ? ` (${plan.fallbackReason.replaceAll("_", " ")})` : ""}.
                </span>
              </span>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={handleAskAboutBrief}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-11 rounded-lg bg-accent-wash hover:bg-accent text-accent hover:text-white border border-accent text-xs font-semibold transition-colors shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask Copilot about this brief</span>
          </motion.button>
        </div>

        {isPlanLoading && (
          <p className="text-xs font-medium text-accent">
            Updating synthesis for updated household parameters...
          </p>
        )}

        <p className="text-sm leading-relaxed text-pretty text-ink-secondary max-w-[52ch]">
          {conciseSummary(plan.summary)}
        </p>

        <BriefImpactCards
          outdoorImpactMetric={outdoorImpactMetric}
          outdoorDetail={outdoorDetail}
          transitImpactMetric={transitImpactMetric}
          transitDetail={transitDetail}
          indoorImpactMetric={indoorImpactMetric}
          indoorDetail={`Est. ${indoorAir.estimatedIndoorPm25} µg/m³ indoor`}
          onJumpToTab={onJumpToTab}
        />
      </div>
    </section>
  );
}
