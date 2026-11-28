"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  WindowsState,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { calculateIndoorPm25 } from "@/lib/calculators/indoor-air";
import { calculatePollutantSubIndex, getNaqiCategory } from "@/lib/aqi/naqi";
import { getNaqiTheme, NAQI_THEMES } from "@/lib/aqi/theme";
import { EnvironmentalBadgeIcon } from "./EnvironmentalBadgeIcon";
import { MechanismDisclosure } from "./MechanismDisclosure";
import { ParticulateCanvas } from "./ParticulateCanvas";
import {
  Home,
  Wind,
  AlertTriangle,
  Lock,
  ArrowDownRight,
  Info,
  RotateCcw,
  Check,
} from "lucide-react";

interface IndoorActionLabProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  plan: AssistantPlanResponse;
  analytics: ComputedAnalytics;
  onApplyProfile?: (updated: HouseholdProfile) => void;
}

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

  const [simWindows, setSimWindows] = useState<WindowsState>(
    profile.windowsState
  );
  const [simPurifier, setSimPurifier] = useState<boolean>(
    profile.hasAirPurifier
  );
  const [simIncense, setSimIncense] = useState<boolean>(
    profile.usesIncenseOrSolidFuel
  );

  useEffect(() => {
    setSimWindows(profile.windowsState);
    setSimPurifier(profile.hasAirPurifier);
    setSimIncense(profile.usesIncenseOrSolidFuel);
  }, [
    profile.windowsState,
    profile.hasAirPurifier,
    profile.usesIncenseOrSolidFuel,
  ]);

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
      subIndex !== null
        ? Math.round(subIndex)
        : indoorAir.estimatedIndoorNaqi;
    const simulatedCategory = getNaqiCategory(simulatedNaqi);
    const deltaPm25 = Math.round(
      simulatedPm25 - indoorAir.estimatedIndoorPm25
    );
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

  const simTheme = getNaqiTheme(simMetrics.simulatedCategory);
  const SimIcon = simTheme.icon;
  const simBarRatio = Math.min(1, Math.max(0.03, simMetrics.simulatedNaqi / 500));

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

  const getDirectiveConfig = () => {
    switch (indoorAir.ventilationDirective) {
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
  };

  const directiveConfig = getDirectiveConfig();
  const DirectiveIcon = directiveConfig.icon;

  return (
    <div className="space-y-6">
      {/* Side-by-Side Outdoor vs Indoor Ledger (symmetrical gap-px track) */}
      <div className="rounded-xl border border-subtle bg-border-subtle gap-px grid grid-cols-1 md:grid-cols-2 overflow-hidden elevation-1">
        <div className="bg-surface p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
              <span className="font-semibold text-ink">
                Ambient Outdoor Atmosphere
              </span>
              <span className="font-medium text-ink-muted">
                {snapshot.location.name}
              </span>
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
                {snapshot.pollutants.pm25 ?? 0} µg/m³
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
              <span className="text-xs text-ink-muted font-medium">
                Envelope Physics
              </span>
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
                    ({indoorAir.estimatedRangeUgM3.low}–{indoorAir.estimatedRangeUgM3.high} µg/m³)
                  </span>
                )}
              </span>
              <span>
                Envelope:{" "}
                <strong className="capitalize text-ink">
                  {profile.windowsState}
                </strong>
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
            <h3 className="font-display text-base font-semibold">
              {directiveConfig.label}
            </h3>
            <p className="text-xs mt-1 leading-relaxed max-w-2xl">
              {indoorAir.ventilationAdvisory}
            </p>
          </div>
        </div>

        {exposureWindows.bestVentilationWindow && (
          <div
            className={`pt-3 border-t sm:pt-0 sm:border-t-0 sm:border-l sm:pl-4 text-xs shrink-0 sm:text-right ${directiveConfig.cardBorder}`}
          >
            <div className="text-xs text-ink-muted font-medium">
              Optimal Aeration Window
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
              {exposureWindows.bestVentilationWindow.startHour
                .toString()
                .padStart(2, "0")}
              :00 –{" "}
              {exposureWindows.bestVentilationWindow.endHour
                .toString()
                .padStart(2, "0")}
              :00
            </div>
            <div className="text-xs font-mono tabular-nums text-success font-semibold">
              Avg NAQI: {exposureWindows.bestVentilationWindow.avgNaqi}
            </div>
          </div>
        )}
      </div>

      {/* 1-Level Interactive Simulator Sheet */}
      <section className="bg-surface border border-subtle rounded-xl elevation-1 overflow-hidden">
        <div className="px-5 py-4 border-b border-subtle flex flex-wrap items-center justify-between gap-2 bg-canvas">
          <h3 className="font-display text-base font-semibold text-balance text-ink">
            Interactive Indoor Envelope Simulator
          </h3>
          <span className="text-xs text-ink-muted font-mono tabular-nums">
            Baseline indoor PM2.5: {indoorAir.estimatedIndoorPm25} µg/m³
          </span>
        </div>

        {/* Interactive What-If Control Bar & Live Haze Meter */}
        <div
          data-testid="indoor-whatif-simulator"
          className="space-y-4"
        >
          <div className="px-4 sm:px-5 pt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-muted">
              Toggle sealing, HEPA filtration, or indoor smoke sources to recalculate projected indoor PM2.5 live.
            </p>

            {hasSimChanges && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetSimulation}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-control bg-surface text-xs font-semibold text-ink-secondary hover:text-ink transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Simulation</span>
                </button>

                {onApplyProfile && (
                  <button
                    type="button"
                    onClick={handleApplySimulation}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Apply to Profile</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Dual Particulate Chamber (flat hairline gap-px track, zero nested cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 bg-border-subtle gap-px border-y border-subtle">
            <div className="relative h-20 bg-subtle overflow-hidden p-3 flex flex-col justify-between">
              <ParticulateCanvas
                pm25={outdoorPm25}
                variant="chamber"
                label="Ambient Outdoor Chamber"
              />
              <div className="relative z-10 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Outdoor Atmosphere</span>
                <span className="font-mono tabular-nums text-xs font-bold text-ink bg-surface/85 px-1.5 py-0.5 rounded">
                  {outdoorPm25} µg/m³
                </span>
              </div>
              <div className="relative z-10 text-xs text-ink-muted">
                Unfiltered baseline particulate field
              </div>
            </div>

            <div className="relative h-20 bg-canvas overflow-hidden p-3 flex flex-col justify-between">
              <ParticulateCanvas
                pm25={simMetrics.simulatedPm25}
                variant="chamber"
                label="Simulated Indoor Clearing Chamber"
              />
              <div className="relative z-10 flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Indoor Clearing Chamber</span>
                <span className="font-mono tabular-nums text-xs font-bold text-ink bg-surface/85 px-1.5 py-0.5 rounded">
                  {simMetrics.simulatedPm25} µg/m³
                </span>
              </div>
              <div className="relative z-10 text-xs text-ink-muted flex items-center justify-between">
                <span>
                  {simPurifier ? "HEPA capture active (-65%)" : "Passive envelope"}
                </span>
                {simMetrics.reductionPercent > 0 && (
                  <span className="text-success font-semibold font-mono text-xs">
                    -{simMetrics.reductionPercent}% PM2.5
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-5 pb-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              aria-pressed={simWindows === "sealed"}
              onClick={() =>
                setSimWindows((prev) =>
                  prev === "sealed"
                    ? profile.windowsState === "sealed"
                      ? "open"
                      : profile.windowsState
                    : "sealed"
                )
              }
              className={`min-h-[44px] p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                simWindows === "sealed"
                  ? "bg-accent-wash border-accent text-ink"
                  : "bg-canvas border-control text-ink-secondary hover:border-accent"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind={simWindows === "sealed" ? "windows_sealed" : "windows_open"}
                tone={simWindows === "sealed" ? "accent" : "default"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">
                  Seal All Windows
                </div>
                <div className="text-xs text-ink-muted capitalize">
                  {simWindows} envelope
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={simPurifier}
              onClick={() => setSimPurifier((prev) => !prev)}
              className={`min-h-[44px] p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                simPurifier
                  ? "bg-success-surface border-success text-ink"
                  : "bg-canvas border-control text-ink-secondary hover:border-accent"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind="purifier"
                tone={simPurifier ? "success" : "default"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">
                  HEPA Air Purifier
                </div>
                <div className="text-xs text-ink-muted">
                  {simPurifier ? "Active (-65% PM2.5)" : "Off (0% capture)"}
                </div>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={!simIncense}
              onClick={() => setSimIncense((prev) => !prev)}
              className={`min-h-[44px] p-3 rounded-lg border text-left transition-all duration-150 flex items-center gap-3 ${
                !simIncense
                  ? "bg-accent-wash border-accent text-ink"
                  : "bg-warning-surface border-warning text-warning"
              }`}
            >
              <EnvironmentalBadgeIcon
                kind="incense"
                tone={!simIncense ? "default" : "warning"}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">
                  Stop Incense / Coils
                </div>
                <div className="text-xs text-ink-muted">
                  {simIncense ? "Active (+45 µg/m³ load)" : "Zero indoor plume"}
                </div>
              </div>
            </button>
          </div>

          {/* Animated Live Simulated Indoor Haze Meter (flat tonal strip, zero nested card border) */}
          <div className="rounded-lg bg-subtle p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">
                  Projected Indoor:
                </span>
                <span
                  data-testid="simulated-indoor-pm25"
                  className="font-mono tabular-nums text-sm font-bold text-ink"
                >
                  {simMetrics.simulatedPm25} µg/m³
                </span>
                <span
                  data-testid="simulated-indoor-naqi"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold ${simTheme.badgeBg}`}
                >
                  <SimIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    NAQI {simMetrics.simulatedNaqi} · {simMetrics.simulatedCategory}
                  </span>
                </span>
              </div>

              <span
                className={`font-mono tabular-nums font-semibold ${
                  simMetrics.deltaPm25 < 0
                    ? "text-success"
                    : simMetrics.deltaPm25 > 0
                    ? "text-danger"
                    : "text-ink-muted"
                }`}
              >
                {simMetrics.reductionPercent > 0
                  ? `-${simMetrics.reductionPercent}% vs baseline (${simMetrics.deltaPm25} µg/m³)`
                  : simMetrics.reductionPercent < 0
                  ? `+${Math.abs(simMetrics.reductionPercent)}% vs baseline (+${simMetrics.deltaPm25} µg/m³)`
                  : "Matches baseline"}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-surface overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: simBarRatio }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  transformOrigin: "left",
                  backgroundColor: simTheme.accentColor,
                }}
                className="h-full rounded-full"
              />
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Quantified Home Air Interventions (1-level cards under borderless section heading) */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-balance text-ink">
          Simulated Home Air Interventions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {indoorAir.interventions.map((item) => (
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
                  <span className="text-ink-muted block">
                    Net Particulate Saved
                  </span>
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

      {/* Household Clean-Air Protocols (1-level cards under borderless section heading) */}
      {plan.indoorHacks.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-balance text-ink">
            Household Clean-Air Protocols
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plan.indoorHacks.map((hack, idx) => (
              <article
                key={idx}
                className="rounded-xl border border-subtle bg-surface p-4 sm:p-5 elevation-1 text-xs flex flex-col justify-between gap-3 hover:-translate-y-0.5 hover:shadow-level-2 transition-all duration-150"
              >
                <div>
                  <h4 className="font-semibold text-ink text-sm mb-1.5 text-balance">
                    {hack.title}
                  </h4>
                  <p className="text-ink-secondary leading-relaxed">
                    {hack.action}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="px-3 py-2 rounded-md bg-subtle text-ink">
                    <span className="font-semibold">Direct Impact: </span>
                    <span className="text-success font-medium">
                      {hack.directImpact}
                    </span>
                  </div>

                  <MechanismDisclosure explanation={hack.whyMechanism} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
