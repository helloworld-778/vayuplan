"use client";

import React from "react";
import { Clock } from "lucide-react";
import {
  ActionRecommendation,
  AirQualitySnapshot,
  AssistantPlanResponse,
  EffortLevel,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import { HourlyExposureChart } from "@/components/HourlyExposureChart";
import { MechanismDisclosure } from "@/components/MechanismDisclosure";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";
import { DaypartPostureGrid } from "@/components/routine/DaypartPostureGrid";

/** Props for the Daily Routine & Safe Hours workspace tab. */
export interface RoutinePlannerProps {
  snapshot: AirQualitySnapshot;
  plan: AssistantPlanResponse;
  analytics: ComputedAnalytics;
}

function EffortBadge({ level }: { level: EffortLevel }) {
  switch (level) {
    case "zero_cost":
      return (
        <span
          className={`text-xs px-2 py-0.5 rounded border font-medium ${NAQI_THEMES.Good.badgeBg}`}
        >
          Zero Cost
        </span>
      );
    case "low_cost":
      return (
        <span className="text-xs px-2 py-0.5 rounded bg-accent-wash text-accent border border-accent-border font-medium">
          Low Cost
        </span>
      );
    case "moderate":
      return (
        <span
          className={`text-xs px-2 py-0.5 rounded border font-medium ${NAQI_THEMES.Moderate.badgeBg}`}
        >
          Moderate Investment
        </span>
      );
  }
}

function ActionRow({ item }: { item: ActionRecommendation }) {
  return (
    <article className="rounded-xl border border-subtle bg-surface p-4 sm:p-5 elevation-1 flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:shadow-level-2 transition-all duration-150">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
            <span className="text-xs font-mono tabular-nums font-semibold text-ink-muted">
              {item.timeframe}
            </span>
          </div>
          <EffortBadge level={item.effortLevel} />
        </div>

        <h4 className="text-sm font-semibold text-ink text-balance">{item.title}</h4>
        <p className="text-xs text-ink-secondary leading-relaxed">{item.action}</p>
      </div>

      <div className="space-y-2">
        <div className="px-3 py-2 rounded-md bg-subtle text-xs text-ink">
          <span className="font-semibold">Direct Impact: </span>
          <span className="font-medium text-success">{item.directImpact}</span>
        </div>

        <MechanismDisclosure explanation={item.whyMechanism} />
      </div>
    </article>
  );
}

function RoutineSectionList({
  title,
  items,
  prefix,
}: {
  title: string;
  items: ActionRecommendation[];
  prefix: string;
}) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <h3 className="font-display text-base font-semibold text-balance text-ink">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item, idx) => (
          <ActionRow key={`${prefix}-${idx}`} item={item} />
        ))}
      </div>
    </section>
  );
}

/**
 * Combines interactive diurnal curve scrubbing, shifting/ventilation summaries,
 * 4-daypart safety posture, and chronological AI/fallback action protocols.
 */
export function RoutinePlanner({ snapshot, plan, analytics }: RoutinePlannerProps) {
  const { exposureWindows } = analytics;

  return (
    <div className="space-y-6">
      <HourlyExposureChart
        hourlyForecast={snapshot.hourlyForecast}
        bestWindow={exposureWindows.bestOutdoorWindow}
        worstWindow={exposureWindows.worstSmogWindow}
      />

      <div className="rounded-xl border border-subtle bg-border-subtle gap-px grid grid-cols-1 md:grid-cols-2 overflow-hidden elevation-1">
        <div className="bg-surface hover:bg-canvas transition-colors p-4 sm:p-5 flex items-start gap-3">
          <EnvironmentalBadgeIcon kind="afternoon" tone="success" size="md" />
          <div>
            <h3 className="text-xs font-semibold text-balance text-ink">
              Temporal Activity Shifting Potential
            </h3>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              Shifting outdoor errands from peak smog to the cleanest solar window cuts estimated
              inhaled PM2.5 by{" "}
              <strong className="text-success font-mono tabular-nums font-bold">
                {exposureWindows.pm25ReductionPercent}%
              </strong>
              .
            </p>
          </div>
        </div>

        <div className="bg-surface hover:bg-canvas transition-colors p-4 sm:p-5 flex items-start gap-3">
          <EnvironmentalBadgeIcon
            kind={exposureWindows.bestVentilationWindow ? "windows_open" : "windows_sealed"}
            tone={exposureWindows.bestVentilationWindow ? "success" : "danger"}
            size="md"
          />
          <div>
            <h3 className="text-xs font-semibold text-balance text-ink">
              Natural Ventilation Window
            </h3>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              {exposureWindows.ventilationReason}
            </p>
          </div>
        </div>
      </div>

      <DaypartPostureGrid dayparts={exposureWindows.dayparts} />

      <div className="space-y-6">
        <RoutineSectionList
          title="Morning Routine Protocol"
          items={plan.morningRoutine}
          prefix="morning"
        />
        <RoutineSectionList
          title="Afternoon Protocol"
          items={plan.afternoonRoutine}
          prefix="afternoon"
        />
        <RoutineSectionList
          title="Evening Inversion & Night Protocol"
          items={plan.eveningRoutine}
          prefix="evening"
        />
      </div>

      <footer className="p-4 rounded-xl border border-subtle bg-surface text-xs text-ink-muted">
        <p className="leading-relaxed text-pretty">{plan.disclaimer}</p>
      </footer>
    </div>
  );
}
