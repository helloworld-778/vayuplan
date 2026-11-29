"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Lock, Wind } from "lucide-react";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  WindowsState,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { VentilationDirective, calculateIndoorPm25 } from "@/lib/calculators/indoor-air";
import { calculatePollutantSubIndex, getNaqiCategory } from "@/lib/aqi/naqi";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import { OutdoorIndoorLedger } from "@/components/indoor/OutdoorIndoorLedger";
import { ParticulateChamberPanel } from "@/components/indoor/ParticulateChamberPanel";
import { InterventionCardGrid } from "@/components/indoor/InterventionCardGrid";

/** Props for the Indoor Envelope & Action Lab workspace tab. */
export interface IndoorActionLabProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  plan: AssistantPlanResponse;
  analytics: ComputedAnalytics;
  onApplyProfile?: (updated: HouseholdProfile) => void;
}

function getDirectiveConfig(directive: VentilationDirective) {
  switch (directive) {
    case "OPEN_WINDOWS":
      return {
        label: "Open Windows for Natural Aeration",
        containerClass: NAQI_THEMES.Good.badgeBg,
        cardBorder: NAQI_THEMES.Good.badgeBorder,
        icon: Wind,
      };
    case "BRIEF_VENTILATION":
      return {
        label: "Brief Controlled Aeration (15 min)",
        containerClass: NAQI_THEMES.Moderate.badgeBg,
        cardBorder: NAQI_THEMES.Moderate.badgeBorder,
        icon: AlertTriangle,
      };
    case "SEAL_WINDOWS":
      return {
        label: "Seal All External Windows & Balconies",
        containerClass: NAQI_THEMES["Very Poor"].badgeBg,
        cardBorder: NAQI_THEMES["Very Poor"].badgeBorder,
        icon: Lock,
      };
  }
}

/**
 * Indoor air quality comparison, ventilation directive, live envelope simulator,
 * and household clean-air action cards.
 */
export function IndoorActionLab({
  snapshot,
  profile,
  plan,
  analytics,
  onApplyProfile,
}: IndoorActionLabProps) {
  const { indoorAir, exposureWindows } = analytics;
  const [simWindows, setSimWindows] = useState<WindowsState>(profile.windowsState);
  const [simPurifier, setSimPurifier] = useState<boolean>(profile.hasAirPurifier);
  const [simIncense, setSimIncense] = useState<boolean>(profile.usesIncenseOrSolidFuel);

  useEffect(() => {
    setSimWindows(profile.windowsState);
    setSimPurifier(profile.hasAirPurifier);
    setSimIncense(profile.usesIncenseOrSolidFuel);
  }, [profile.windowsState, profile.hasAirPurifier, profile.usesIncenseOrSolidFuel]);

  const outdoorPm25 = snapshot.pollutants.pm25 ?? 0;

  const simMetrics = useMemo(() => {
    const simulatedPm25 = calculateIndoorPm25(outdoorPm25, simWindows, simIncense, simPurifier);
    const subIndex = calculatePollutantSubIndex("pm25", simulatedPm25);
    const simulatedNaqi = subIndex !== null ? Math.round(subIndex) : indoorAir.estimatedIndoorNaqi;
    const simulatedCategory = getNaqiCategory(simulatedNaqi);
    const deltaPm25 = Math.round(simulatedPm25 - indoorAir.estimatedIndoorPm25);
    const reductionPercent =
      indoorAir.estimatedIndoorPm25 > 0
        ? Math.round(
            ((indoorAir.estimatedIndoorPm25 - simulatedPm25) / indoorAir.estimatedIndoorPm25) * 100
          )
        : 0;
    return { simulatedPm25, simulatedNaqi, simulatedCategory, deltaPm25, reductionPercent };
  }, [
    outdoorPm25,
    simWindows,
    simIncense,
    simPurifier,
    indoorAir.estimatedIndoorNaqi,
    indoorAir.estimatedIndoorPm25,
  ]);

  const hasSimChanges =
    simWindows !== profile.windowsState ||
    simPurifier !== profile.hasAirPurifier ||
    simIncense !== profile.usesIncenseOrSolidFuel;

  const directiveConfig = getDirectiveConfig(indoorAir.ventilationDirective);
  const DirectiveIcon = directiveConfig.icon;

  return (
    <div className="space-y-6">
      <OutdoorIndoorLedger
        snapshot={snapshot}
        outdoorPm25={outdoorPm25}
        windowsState={profile.windowsState}
        indoorAir={indoorAir}
      />

      <div
        className={`p-5 rounded-xl border ${directiveConfig.containerClass} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-lg bg-surface flex items-center justify-center shrink-0 border ${directiveConfig.cardBorder}`}
          >
            <DirectiveIcon className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold">{directiveConfig.label}</h3>
            <p className="text-xs mt-1 leading-relaxed max-w-2xl">
              {indoorAir.ventilationAdvisory}
            </p>
          </div>
        </div>

        {exposureWindows.bestVentilationWindow && (
          <div
            className={`pt-3 border-t sm:pt-0 sm:border-t-0 sm:border-l sm:pl-4 text-xs shrink-0 sm:text-right ${directiveConfig.cardBorder}`}
          >
            <div className="text-xs text-ink-muted font-medium">Optimal Aeration Window</div>
            <div className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
              {exposureWindows.bestVentilationWindow.startHour.toString().padStart(2, "0")}:00 –{" "}
              {exposureWindows.bestVentilationWindow.endHour.toString().padStart(2, "0")}:00
            </div>
            <div className="text-xs font-mono tabular-nums text-success font-semibold">
              Avg NAQI: {exposureWindows.bestVentilationWindow.avgNaqi}
            </div>
          </div>
        )}
      </div>

      <ParticulateChamberPanel
        outdoorPm25={outdoorPm25}
        baselineIndoorPm25={indoorAir.estimatedIndoorPm25}
        profileWindowsState={profile.windowsState}
        simWindows={simWindows}
        simPurifier={simPurifier}
        simIncense={simIncense}
        hasSimChanges={hasSimChanges}
        simMetrics={simMetrics}
        onToggleSealedWindows={() =>
          setSimWindows((prev) =>
            prev === "sealed"
              ? profile.windowsState === "sealed"
                ? "open"
                : profile.windowsState
              : "sealed"
          )
        }
        onTogglePurifier={() => setSimPurifier((prev) => !prev)}
        onToggleIncense={() => setSimIncense((prev) => !prev)}
        onReset={() => {
          setSimWindows(profile.windowsState);
          setSimPurifier(profile.hasAirPurifier);
          setSimIncense(profile.usesIncenseOrSolidFuel);
        }}
        onApply={
          onApplyProfile
            ? () =>
                onApplyProfile({
                  ...profile,
                  windowsState: simWindows,
                  hasAirPurifier: simPurifier,
                  usesIncenseOrSolidFuel: simIncense,
                })
            : undefined
        }
      />

      <InterventionCardGrid
        interventions={indoorAir.interventions}
        indoorHacks={plan.indoorHacks}
      />
    </div>
  );
}
