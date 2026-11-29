"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Radio, Database, RefreshCw } from "lucide-react";
import { AirQualitySnapshot, NaqiCategory } from "@/types/air-quality";
import { EVALUATOR_PRESETS } from "@/lib/presets";
import { formatIstTime, getNaqiTheme } from "@/lib/aqi/theme";
import { AtmosphericLayer } from "@/components/AtmosphericLayer";
import { ParticulateCanvas } from "@/components/ParticulateCanvas";
import { RadialNaqiGauge } from "@/components/RadialNaqiGauge";
import { TelemetryBeacon } from "@/components/TelemetryBeacon";
import { MiniSoundingSparkline } from "@/components/landing/MiniSoundingSparkline";
import { optimizeExposureWindows } from "@/lib/calculators/exposure-windows";
import { fetchJsonSafe } from "@/lib/http/fetch-json";

const PREVIEW_PRESET_IDS = [
  "delhi-commuter",
  "mumbai-family",
  "kolkata-senior",
  "bengaluru-student",
] as const;

/**
 * Interactive landing-page city sounding preview card showcasing live NAQI telemetry,
 * particulate atmosphere particles, 24h sparkline, and handoff into `/assistant`.
 */
export function LiveCitySoundingCard({
  onCategoryChange,
}: {
  onCategoryChange?: (category: NaqiCategory | null) => void;
}) {
  const [activePresetId, setActivePresetId] = useState<string>("delhi-commuter");
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const activePreset =
    EVALUATOR_PRESETS[activePresetId] || EVALUATOR_PRESETS["delhi-commuter"];

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);
    onCategoryChange?.(null);

    const loc = activePreset.location;
    fetchJsonSafe<AirQualitySnapshot>(
      `/api/air-quality?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(
        loc.name
      )}&state=${encodeURIComponent(loc.state)}`,
      { signal: controller.signal },
      "Unable to fetch live telemetry."
    )
      .then((data) => {
        setSnapshot(data);
        setIsLoading(false);
        onCategoryChange?.(data.category);
      })
      .catch((err) => {
        if ((err as Error).name === "AbortError") return;
        setErrorMsg((err as Error).message || "Telemetry unavailable.");
        setIsLoading(false);
        onCategoryChange?.(null);
      });

    return () => controller.abort();
  }, [activePreset, retryCount, onCategoryChange]);

  const windowSummary = useMemo(() => {
    if (!snapshot) return null;
    return optimizeExposureWindows(snapshot.hourlyForecast, activePreset.profile);
  }, [snapshot, activePreset.profile]);

  const theme = snapshot ? getNaqiTheme(snapshot.category) : null;
  const CategoryIcon = theme?.icon;
  const isCitySettled =
    !isLoading &&
    !errorMsg &&
    snapshot !== null &&
    snapshot.location.name === activePreset.location.name;

  return (
    <div className="relative bg-obsidian text-ink-on-dark border border-dark rounded-xl elevation-2 overflow-hidden">
      {/* Live AQI-Reactive Obsidian Atmospheric Mist & Light-Ray Backdrop */}
      <AtmosphericLayer
        category={isCitySettled ? snapshot.category : null}
        variant="obsidian"
      />
      {isCitySettled && snapshot && (
        <ParticulateCanvas
          pm25={snapshot.pollutants.pm25 ?? 50}
          variant="obsidian-hero"
          label="Live city sounding particulate field"
        />
      )}

      {/* Segmented City Switcher */}
      <div className="relative px-4 sm:px-5 pt-4 pb-3 border-b border-dark bg-obsidian-elevated">
        <div
          role="tablist"
          aria-label="Select live Indian city preview"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
        >
          {PREVIEW_PRESET_IDS.map((id) => {
            const preset = EVALUATOR_PRESETS[id];
            const isSelected = activePresetId === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActivePresetId(id)}
                className={`relative px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[44px] border flex items-center justify-center gap-2 ${
                  isSelected
                    ? "bg-obsidian text-accent-on-dark border-accent-on-dark"
                    : "bg-transparent text-ink-on-dark-muted border-dark hover:text-ink-on-dark"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="landing-city-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 bg-obsidian rounded-lg -z-0"
                    aria-hidden="true"
                  />
                )}
                <TelemetryBeacon
                  isActive={isSelected}
                  isLoading={isSelected && isLoading}
                  isReady={isSelected && isCitySettled}
                  category={isSelected && isCitySettled ? snapshot.category : null}
                  onDarkSurface={true}
                  className="relative z-10"
                />
                <span className="relative z-10 truncate">{preset.location.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Telemetry Readout Body */}
      <div className="relative p-5 sm:p-6">
        {isLoading && !snapshot ? (
          <div
            className="space-y-4 animate-pulse"
            aria-busy="true"
            aria-label="Loading live city telemetry"
          >
            <div className="h-24 w-48 bg-obsidian-elevated rounded-lg" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-16 bg-obsidian-elevated rounded-md" />
              <div className="h-16 bg-obsidian-elevated rounded-md" />
              <div className="h-16 bg-obsidian-elevated rounded-md" />
            </div>
            <div className="h-24 bg-obsidian-elevated rounded-md" />
          </div>
        ) : errorMsg && !snapshot ? (
          <div className="p-5 rounded-lg bg-danger-surface border border-danger text-xs text-danger space-y-3">
            <p className="font-semibold">
              Live preview unavailable for {activePreset.location.name}: {errorMsg}
            </p>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg bg-surface border border-danger text-danger font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Fetch</span>
            </button>
          </div>
        ) : snapshot && theme && CategoryIcon ? (
          <motion.div
            key={snapshot.location.name}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5">
                <RadialNaqiGauge
                  naqi={snapshot.naqi}
                  category={snapshot.category}
                  size="md"
                />

                <div className="space-y-2">
                  <div className="text-xs font-medium text-ink-on-dark-muted">
                    {snapshot.location.name}, {snapshot.location.state} · Live CPCB NAQI
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold ${theme.darkBadgeBg}`}
                  >
                    <CategoryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{snapshot.category}</span>
                    <span className="font-mono font-normal opacity-90">
                      ({theme.rangeLabel})
                    </span>
                  </span>
                  <p className="text-xs text-ink-on-dark-muted max-w-[220px] leading-snug">
                    {theme.shortAdvice}
                  </p>
                </div>
              </div>

              {isLoading && (
                <span className="text-xs font-mono text-accent-on-dark inline-flex items-center gap-1.5 self-start">
                  <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                  <span>Updating...</span>
                </span>
              )}
            </div>

            {/* 3 Micro-Telemetry Wells */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-obsidian-elevated border border-dark rounded-lg p-3">
                <div className="text-xs text-ink-on-dark-muted">PM2.5</div>
                <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-ink-on-dark">
                  {snapshot.pollutants.pm25 !== null
                    ? `${snapshot.pollutants.pm25.toFixed(1)}`
                    : "—"}
                  <span className="text-xs font-normal text-ink-on-dark-muted ml-1">
                    µg/m³
                  </span>
                </div>
              </div>

              <div className="bg-obsidian-elevated border border-dark rounded-lg p-3">
                <div className="text-xs text-ink-on-dark-muted">Dominant</div>
                <div className="mt-0.5 text-base font-bold font-mono uppercase text-ink-on-dark">
                  {snapshot.dominantPollutant}
                </div>
              </div>

              <div className="bg-obsidian-elevated border border-dark rounded-lg p-3">
                <div className="text-xs text-ink-on-dark-muted">Best 2h</div>
                <div className="mt-0.5 text-sm sm:text-base font-bold font-mono tabular-nums text-accent-on-dark">
                  {windowSummary?.bestOutdoorWindow
                    ? `${windowSummary.bestOutdoorWindow.startHour
                        .toString()
                        .padStart(2, "0")}:00–${windowSummary.bestOutdoorWindow.endHour
                        .toString()
                        .padStart(2, "0")}:00`
                    : "Indoors"}
                </div>
              </div>
            </div>

            <MiniSoundingSparkline
              forecast={snapshot.hourlyForecast}
              bestWindow={windowSummary?.bestOutdoorWindow ?? null}
              accentStroke={theme.darkAccentColor}
            />

            {/* Provenance + Handoff Footer */}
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
                  <span className="truncate max-w-[230px]">
                    {snapshot.stationName}
                  </span>
                </div>
                <div className="font-mono tabular-nums">
                  {formatIstTime(snapshot.stationObservedAt || snapshot.fetchedAt)} IST
                </div>
              </div>

              <Link
                href={`/assistant?preset=${activePreset.id}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-accent-on-dark hover:bg-surface active:scale-[0.98] text-obsidian text-xs sm:text-sm font-semibold transition-all shrink-0"
              >
                <span>Open {activePreset.location.name} in Assistant</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}
