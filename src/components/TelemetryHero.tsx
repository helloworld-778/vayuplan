"use client";

import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { RefreshCw, Radio, Database, MapPin } from "lucide-react";
import { AirQualitySnapshot } from "@/types/air-quality";
import { formatIstTime, getNaqiTheme, NAQI_THEMES } from "@/lib/aqi/theme";
import { AtmosphericLayer } from "@/components/AtmosphericLayer";
import { ParticulateCanvas } from "@/components/ParticulateCanvas";
import { RadialNaqiGauge } from "@/components/RadialNaqiGauge";
import { PollutantMatrix } from "@/components/telemetry/PollutantMatrix";

/** Props for the primary obsidian atmospheric telemetry hero panel. */
export interface TelemetryHeroProps {
  snapshot: AirQualitySnapshot | null;
  isLoading: boolean;
  onRefresh: () => void;
}

/**
 * Displays live CPCB 24h vs 1h NAQI gauge, particulate density field, 6-pollutant
 * source matrix, station distance provenance, and manual telemetry refresh.
 */
export function TelemetryHero({ snapshot, isLoading, onRefresh }: TelemetryHeroProps) {
  const formattedIst = useMemo(() => {
    if (!snapshot) return "";
    const timeStr = snapshot.stationObservedAt || snapshot.fetchedAt;
    return formatIstTime(timeStr);
  }, [snapshot]);

  if (!snapshot) {
    return (
      <section
        aria-label="Air quality telemetry placeholder"
        className="bg-obsidian border border-dark rounded-xl p-6 sm:p-7 elevation-2 animate-pulse"
      >
        <h2 className="sr-only">Live Air Quality Telemetry</h2>
        <div className="h-5 bg-obsidian-elevated w-48 rounded mb-4" />
        <div className="h-24 bg-obsidian-elevated w-48 rounded-lg mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 bg-obsidian-elevated rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  const theme = getNaqiTheme(snapshot.category);
  const IconComponent = theme.icon;

  return (
    <section
      aria-label="Live air quality telemetry"
      data-surface="dark"
      className="relative bg-obsidian text-ink-on-dark border border-dark rounded-xl elevation-2 overflow-hidden flex flex-col justify-between"
    >
      <AtmosphericLayer category={snapshot.category} variant="obsidian" />
      <ParticulateCanvas
        pm25={snapshot.pollutants.pm25 ?? 50}
        variant="obsidian-hero"
        label="Obsidian hero particulate field"
      />

      <div className="relative p-5 sm:p-6 border-b border-dark space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-on-dark-muted">
          <div className="flex flex-wrap items-center gap-2 font-medium">
            <MapPin className="w-3.5 h-3.5 text-accent-on-dark shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-balance text-ink-on-dark">
              {snapshot.location.name}, {snapshot.location.state}
            </h2>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-xs text-ink-on-dark-muted">
              {snapshot.location.lat.toFixed(2)}°N, {snapshot.location.lon.toFixed(2)}°E
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-ink-on-dark-muted font-medium">Dominant:</span>
            <span className="font-mono font-bold uppercase px-2 py-0.5 rounded bg-obsidian-elevated border border-dark text-ink-on-dark">
              {snapshot.dominantPollutant}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex flex-wrap items-center gap-5">
            <RadialNaqiGauge naqi={snapshot.naqi} category={snapshot.category} size="lg" />

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink-on-dark-muted block">
                  {snapshot.averagingBasis === "1h_instantaneous"
                    ? "Instantaneous CPCB Index"
                    : "CPCB-Scale Rolling Index (24h)"}
                </span>
                {snapshot.instantaneousNaqi !== undefined &&
                  snapshot.instantaneousNaqi !== null &&
                  snapshot.averagingBasis === "24h_rolling_cpcb" && (
                    <span
                      title="Current 1-hour particulate/gas spike index on CPCB scale"
                      className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-obsidian-elevated border border-dark text-ink-on-dark"
                    >
                      1h Live Spike: {snapshot.instantaneousNaqi}
                    </span>
                  )}
              </div>
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold ${theme.darkBadgeBg}`}
              >
                <IconComponent className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{snapshot.category}</span>
                <span className="font-mono tabular-nums font-normal opacity-90">
                  ({theme.rangeLabel})
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-ink-on-dark-muted leading-relaxed max-w-sm">
                {theme.shortAdvice}
              </p>
            </div>
          </div>
        </div>
      </div>

      <PollutantMatrix snapshot={snapshot} />

      <footer className="relative px-5 py-3 bg-obsidian-elevated border-t border-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-on-dark-muted">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {snapshot.isDataDelayed ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold ${NAQI_THEMES.Moderate.darkBadgeBg}`}
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Data Delayed (&gt;2h)</span>
            </span>
          ) : snapshot.isFallback ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold ${NAQI_THEMES.Moderate.darkBadgeBg}`}
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CAMS Model Telemetry</span>
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-semibold ${NAQI_THEMES.Good.darkBadgeBg}`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Live CPCB Ground Station</span>
            </span>
          )}

          <span className="font-medium text-ink-on-dark">
            {snapshot.stationName}
            {snapshot.stationDistanceKm !== undefined && (
              <span className="font-mono text-ink-on-dark-muted ml-1 text-xs">
                (~{snapshot.stationDistanceKm} km away)
              </span>
            )}
          </span>

          <span className="font-mono tabular-nums text-ink-on-dark-muted">{formattedIst} IST</span>
        </div>

        <motion.button
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Refresh live air quality data"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-11 bg-obsidian border border-ink-on-dark-muted hover:border-accent-on-dark text-ink-on-dark rounded-lg text-xs font-semibold transition-colors shrink-0 disabled:opacity-55"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-accent-on-dark ${
              isLoading ? "motion-safe:animate-spin" : ""
            }`}
            aria-hidden="true"
          />
          <span>Refresh Live Telemetry</span>
        </motion.button>
      </footer>
    </section>
  );
}
