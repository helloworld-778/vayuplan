"use client";

import type { NaqiCategory } from "@/types/air-quality";

export interface TelemetryBeaconProps {
  isActive: boolean;
  isLoading: boolean;
  isReady: boolean;
  category?: NaqiCategory | null;
  onDarkSurface?: boolean;
  className?: string;
}

type BeaconState = "inactive" | "loading" | "good" | "moderate" | "poor";

function resolveBeaconState({
  isActive,
  isLoading,
  isReady,
  category,
}: Pick<
  TelemetryBeaconProps,
  "isActive" | "isLoading" | "isReady" | "category"
>): BeaconState {
  if (!isActive) return "inactive";
  if (isLoading || !isReady || !category) return "loading";
  if (category === "Good" || category === "Satisfactory") return "good";
  if (category === "Moderate") return "moderate";
  return "poor";
}

/**
 * State-locked telemetry LED beacon for city preset and showcase selector tabs.
 * Never displays a stale category hue while telemetry or recommendations are loading;
 * lights emerald/amber/crimson only once live snapshot + plan settle.
 */
export function TelemetryBeacon({
  isActive,
  isLoading,
  isReady,
  category = null,
  onDarkSurface = false,
  className = "",
}: TelemetryBeaconProps) {
  const state = resolveBeaconState({ isActive, isLoading, isReady, category });

  if (state === "inactive") {
    return (
      <span
        aria-hidden="true"
        data-beacon-state="inactive"
        className={`relative inline-flex w-2 h-2 rounded-full shrink-0 ${
          onDarkSurface ? "bg-ink-on-dark-muted/35" : "bg-ink-muted/45"
        } ${className}`}
      />
    );
  }

  if (state === "loading") {
    return (
      <span
        aria-hidden="true"
        data-beacon-state="loading"
        className={`relative inline-flex w-2 h-2 rounded-full shrink-0 animate-pulse ${
          onDarkSurface ? "bg-ink-on-dark-muted" : "bg-ink-muted"
        } ${className}`}
      />
    );
  }

  const dotClass =
    state === "good"
      ? "bg-led-good"
      : state === "moderate"
      ? "bg-led-moderate"
      : onDarkSurface
      ? "bg-led-poor-dark"
      : "bg-led-poor";

  const ringAnimationClass =
    state === "poor" ? "vayu-sonar-alert" : "vayu-sonar-calm";

  return (
    <span
      aria-hidden="true"
      data-beacon-state={state}
      className={`relative inline-flex items-center justify-center w-2.5 h-2.5 shrink-0 ${className}`}
    >
      <span
        className={`absolute inset-0 rounded-full ${dotClass} ${ringAnimationClass}`}
      />
      <span className={`relative w-2 h-2 rounded-full ${dotClass}`} />
    </span>
  );
}
