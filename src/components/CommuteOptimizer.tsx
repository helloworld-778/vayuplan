"use client";

import React, { useState } from "react";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  CommuteMode,
  HouseholdProfile,
  MaskType,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { getCommuteModeLabel } from "@/lib/calculators/commute-impact";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";
import { MechanismDisclosure } from "@/components/MechanismDisclosure";
import { CommuteComparisonTable } from "@/components/commute/CommuteComparisonTable";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

/** Props for the Commute Exposure & Emissions Optimizer workspace tab. */
export interface CommuteOptimizerProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  plan: AssistantPlanResponse;
  analytics: ComputedAnalytics;
}

const MASK_DISPLAY: Record<MaskType, string> = {
  none: "No mask",
  cloth: "Cloth",
  surgical: "Surgical",
  n95: "N95",
};

/**
 * Evaluates daily inhaled particulate dose, N95 respirator savings, high-smog active transit
 * hazard advisories, 6-mode transit trade-offs, and AI-recommended sustainable commutes.
 */
export function CommuteOptimizer({
  snapshot,
  profile,
  plan,
  analytics,
}: CommuteOptimizerProps) {
  const { commuteImpact } = analytics;
  const isHighSmog = snapshot.naqi > 200;
  const [selectedMode, setSelectedMode] = useState<CommuteMode | null>(null);

  return (
    <div className="space-y-6">
      {/* Unified Two-Column Insights Sheet */}
      <div className="rounded-xl border border-subtle bg-border-subtle gap-px grid grid-cols-1 md:grid-cols-2 overflow-hidden elevation-1">
        {commuteImpact.recommendedAlternative ? (
          <div className="bg-surface hover:bg-canvas transition-colors p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <EnvironmentalBadgeIcon
                  kind={commuteImpact.recommendedAlternative.mode}
                  tone="success"
                  size="sm"
                />
                <div>
                  <h3 className="font-display text-base font-semibold text-balance text-ink">
                    Switch to {commuteImpact.recommendedAlternative.label}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    vs. {getCommuteModeLabel(profile.currentCommuteMode)}
                  </p>
                </div>
              </div>

              <p className="mt-2.5 text-xs text-ink-secondary leading-relaxed">
                {commuteImpact.recommendedAlternative.healthAdvisory}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-subtle text-xs">
              <div className="bg-subtle p-3 rounded-lg">
                <div className="text-xs text-ink-muted">Monthly CO₂ Saved</div>
                <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-success">
                  {commuteImpact.recommendedAlternative.monthlyCo2SavedKg} kg
                </div>
                <div className="text-xs text-ink-muted">22 workdays / mo</div>
              </div>

              <div className="bg-subtle p-3 rounded-lg">
                <div className="text-xs text-ink-muted">Inhaled PM2.5 Delta</div>
                <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-ink">
                  {commuteImpact.recommendedAlternative.deltaInhaledPm25Percent}%
                </div>
                <div className="text-xs text-ink-muted">per round-trip</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-surface hover:bg-canvas transition-colors p-5 flex flex-col justify-center gap-2">
            <div className="flex items-center gap-2.5">
              <EnvironmentalBadgeIcon kind="work_from_home" tone="success" size="sm" />
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-ink">
                  Already at Optimal Transit Baseline
                </h3>
              </div>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Remote work or zero-emission travel is active. No motorized switch required.
            </p>
          </div>
        )}

        <div className="bg-surface hover:bg-canvas transition-colors p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <EnvironmentalBadgeIcon
                kind="mask_n95"
                tone={profile.maskType === "n95" ? "success" : "accent"}
                size="sm"
              />
              <div>
                <h3 className="font-display text-base font-semibold text-ink">
                  N95 Respirator Upgrade Impact
                </h3>
                <p className="text-xs text-ink-muted">
                  Personal respiratory shield across roadside corridors
                </p>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-ink-secondary leading-relaxed">
              {commuteImpact.maskUpgradeImpact.explanation}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-subtle text-xs">
            <div className="bg-subtle p-3 rounded-lg">
              <div className="text-xs text-ink-muted">Dose Reduction</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-success">
                {commuteImpact.maskUpgradeImpact.percentSaved}%
              </div>
              <div className="text-xs text-ink-muted">
                {profile.maskType === "n95"
                  ? "N95 baseline active"
                  : `${MASK_DISPLAY[profile.maskType]} → N95`}
              </div>
            </div>

            <div className="bg-subtle p-3 rounded-lg">
              <div className="text-xs text-ink-muted">PM2.5 Saved</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-ink">
                {commuteImpact.maskUpgradeImpact.savedInhaledUg} µg
              </div>
              <div className="text-xs text-ink-muted">per round-trip</div>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Active Transit Warning when NAQI > 200 */}
      {isHighSmog && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-danger bg-danger-surface text-danger text-xs flex items-start gap-3"
        >
          <AlertTriangle
            className="w-5 h-5 text-danger-icon shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold block text-sm">
              Critical Active Transit Safety Warning (NAQI: {snapshot.naqi} —{" "}
              {snapshot.category})
            </span>
            <p className="mt-1 leading-relaxed">
              Walking or cycling in NAQI &gt; 200 dramatically multiplies inhaled particulate mass
              due to deep lung hyperventilation (1.80 m³/hr ventilation rate). Choose closed metro
              rail, shared cabs, or remote work until pollution disperses.
            </p>
          </div>
        </div>
      )}

      <CommuteComparisonTable
        modes={commuteImpact.modes}
        roundTripKm={commuteImpact.roundTripKm}
        outdoorPm25={commuteImpact.outdoorPm25}
        currentCommuteMode={profile.currentCommuteMode}
        recommendedMode={commuteImpact.recommendedAlternative?.mode}
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
      />

      {plan.sustainableAlternatives.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-balance text-ink">
            Sustainable Transit Actions
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plan.sustainableAlternatives.map((alt, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-subtle bg-surface p-4 sm:p-5 elevation-1 text-xs flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:shadow-level-2 transition-all duration-150"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h4 className="font-semibold text-ink text-sm text-balance">
                      {alt.title}
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-ink-muted">
                      {alt.timeframe}
                    </span>
                  </div>
                  <p className="text-ink-secondary leading-relaxed">{alt.action}</p>
                </div>

                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-md bg-subtle text-ink">
                    <span className="font-semibold">Direct Impact: </span>
                    <span className="text-success font-medium">{alt.directImpact}</span>
                  </div>

                  <MechanismDisclosure explanation={alt.whyMechanism} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
