"use client";

import React from "react";
import { ActionRecommendation } from "@/types/air-quality";
import { IndoorIntervention } from "@/lib/calculators/indoor-air";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";
import { MechanismDisclosure } from "@/components/MechanismDisclosure";
import { ArrowDownRight } from "lucide-react";

/** Props for the indoor quantitative intervention and qualitative clean-air protocol grids. */
export interface InterventionCardGridProps {
  interventions: IndoorIntervention[];
  indoorHacks: ActionRecommendation[];
}

/**
 * Renders quantified physics-based home interventions alongside AI-synthesized
 * low-cost household clean-air protocols.
 */
export function InterventionCardGrid({
  interventions,
  indoorHacks,
}: InterventionCardGridProps) {
  return (
    <>
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-balance text-ink">
          Simulated Home Air Interventions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {interventions.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-subtle bg-surface p-4 sm:p-5 elevation-1 text-xs flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:shadow-level-2 transition-all duration-150"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <EnvironmentalBadgeIcon
                    kind={
                      item.id.includes("purifier")
                        ? "purifier"
                        : item.id.includes("incense")
                        ? "incense"
                        : "windows_sealed"
                    }
                    tone="accent"
                    size="xs"
                  />
                  <h4 className="font-semibold text-ink text-sm text-balance">
                    {item.title}
                  </h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono tabular-nums font-bold px-2 py-0.5 rounded border text-xs shrink-0 ${NAQI_THEMES.Good.badgeBg}`}
                >
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  -{item.percentReduction}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-subtle p-2.5 rounded-md">
                  <span className="text-ink-muted block">Projected Indoor</span>
                  <span className="font-bold font-mono tabular-nums text-ink text-sm">
                    {item.projectedIndoorPm25} µg/m³
                  </span>
                </div>

                <div className="bg-subtle p-2.5 rounded-md">
                  <span className="text-ink-muted block">Net Particulate Saved</span>
                  <span className="font-bold font-mono tabular-nums text-success text-sm">
                    {item.pm25SavedUgM3} µg/m³
                  </span>
                </div>
              </div>

              <MechanismDisclosure explanation={item.explanation} />
            </article>
          ))}
        </div>
      </section>

      {indoorHacks.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-balance text-ink">
            Household Clean-Air Protocols
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {indoorHacks.map((hack, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-subtle bg-surface p-4 sm:p-5 elevation-1 text-xs flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:shadow-level-2 transition-all duration-150"
              >
                <div>
                  <h4 className="font-semibold text-ink text-sm mb-1.5 text-balance">
                    {hack.title}
                  </h4>
                  <p className="text-ink-secondary leading-relaxed">{hack.action}</p>
                </div>

                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-md bg-subtle text-ink">
                    <span className="font-semibold">Direct Impact: </span>
                    <span className="text-success font-medium">{hack.directImpact}</span>
                  </div>

                  <MechanismDisclosure explanation={hack.whyMechanism} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
