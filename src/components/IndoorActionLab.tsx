"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  WindowsState,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import {
  VentilationDirective,
  calculateIndoorPm25,
} from "@/lib/calculators/indoor-air";
import { calculatePollutantSubIndex, getNaqiCategory } from "@/lib/aqi/naqi";
import { getNaqiTheme, NAQI_THEMES } from "@/lib/aqi/theme";
import { ParticulateChamberPanel } from "@/components/indoor/ParticulateChamberPanel";
import { InterventionCardGrid } from "@/components/indoor/InterventionCardGrid";
import { Home, Wind, AlertTriangle, Lock, Info } from "lucide-react";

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
  const indoorTheme = getNaqiTheme(indoorAir.estimatedIndoorCategory);
  const outdoorTheme = getNaqiTheme(snapshot.category);
  const IndoorIcon = indoorTheme.icon;
  const OutdoorIcon = outdoorTheme.icon;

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
    const simulatedPm25 = calculateIndoorPm25(
      outdoorPm25,
      simWindows,
      simIncense,
      simPurifier
    );
    const subIndex = calculatePollutantSubIndex("pm25", simulatedPm25);
    const simulatedNaqi =
      subIndex !== null ? Math.round(subIndex) : indoorAir.estimatedIndoorNaqi;
    const simulatedCategory = getNaqiCategory(simulatedNaqi);
    const deltaPm25 = Math.round(simulatedPm25 - indoorAir.estimatedIndoorPm25);
    const reductionPercent =
      indoorAir.estimatedIndoorPm25 > 0
        ? Math.round(
            ((indoorAir.estimatedIndoorPm25 - simulatedPm25) /
              indoorAir.estimatedIndoorPm25) *
              100
          )
        : 0;
    return {
      simulatedPm25,
      simulatedNaqi,
      simulatedCategory,
      deltaPm25,
      reductionPercent,
    };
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

  const handleResetSimulation = () => {
    setSimWindows(profile.windowsState);
    setSimPurifier(profile.hasAirPurifier);
    setSimIncense(profile.usesIncenseOrSolidFuel);
  };

  const handleApplySimulation = () => {
    onApplyProfile?.({
      ...profile,
      windowsState: simWindows,
      hasAirPurifier: simPurifier,
      usesIncenseOrSolidFuel: simIncense,
    });
  };

  const directiveConfig = getDirectiveConfig(indoorAir.ventilationDirective);
  const DirectiveIcon = directiveConfig.icon;

  return (
    <div className="space-y-6">
      {/* Side-by-Side Outdoor vs Indoor Ledger */}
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
              PM2.5:{" "}
              <strong className="font-mono tabular-nums text-ink">
                {outdoorPm25} µg/m³
              </strong>
            </span>
            <span>
              Dominant:{" "}
              <strong className="font-mono uppercase text-ink">
                {snapshot.dominantPollutant}
              </strong>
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
                    ({indoorAir.estimatedRangeUgM3.low}–{indoorAir.estimatedRangeUgM3.high}{" "}
                    µg/m³)
                  </span>
                )}
              </span>
              <span>
                Envelope:{" "}
                <strong className="capitalize text-ink">{profile.windowsState}</strong>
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

      {/* Ventilation Directive Banner */}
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
        onReset={handleResetSimulation}
        onApply={onApplyProfile ? handleApplySimulation : undefined}
      />

      <InterventionCardGrid
        interventions={indoorAir.interventions}
        indoorHacks={plan.indoorHacks}
      />
    </div>
  );
}
