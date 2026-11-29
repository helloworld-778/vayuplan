"use client";

import React from "react";
import { motion } from "framer-motion";
import { MapPin } from "lucide-react";
import { NaqiCategory, ResolvedLocation } from "@/types/air-quality";
import { EvaluatorPreset } from "@/lib/presets";
import { TelemetryBeacon } from "@/components/TelemetryBeacon";

/** Props for the TopBar quick preset navigation strip and modal trigger button. */
export interface PresetQuickSwitcherProps {
  currentLocation?: ResolvedLocation;
  activePresetId: string | null;
  presets: EvaluatorPreset[];
  onSelectPreset?: (preset: EvaluatorPreset) => void;
  isLoading: boolean;
  isPresetReady: boolean;
  activePresetCategory: NaqiCategory | null;
  citiesButtonRef: React.RefObject<HTMLButtonElement | null>;
  onOpenModal: () => void;
}

/**
 * Renders the custom-location badge, 4 evaluator preset quick-switcher buttons
 * with state-locked LED beacons, and the `Ctrl+K` Cities dialog button.
 */
export function PresetQuickSwitcher({
  currentLocation,
  activePresetId,
  presets,
  onSelectPreset,
  isLoading,
  isPresetReady,
  activePresetCategory,
  citiesButtonRef,
  onOpenModal,
}: PresetQuickSwitcherProps) {
  return (
    <div className="w-full xl:w-auto flex flex-wrap lg:flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 xl:pb-0 scrollbar-none">
      {!activePresetId && currentLocation && (
        <div
          className="relative inline-flex items-center gap-2 px-3.5 min-h-11 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 bg-obsidian text-ink-on-dark border-obsidian"
          title={`Active custom city: ${currentLocation.name}`}
        >
          <TelemetryBeacon
            isActive={true}
            isLoading={isLoading || !isPresetReady}
            isReady={isPresetReady}
            category={isPresetReady ? activePresetCategory : null}
            onDarkSurface={true}
            className="relative z-10"
          />
          <span className="relative z-10">{currentLocation.name}</span>
          <span className="relative z-10 text-xs uppercase font-mono px-1 rounded bg-obsidian-elevated border border-dark text-accent-on-dark">
            Custom
          </span>
        </div>
      )}

      {onSelectPreset && (
        <nav
          aria-label="Quick city and persona presets"
          className="inline-flex flex-wrap lg:flex-nowrap items-center gap-1.5"
        >
          {presets.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                title={preset.description}
                aria-label={`${preset.title}: ${preset.description}`}
                aria-pressed={isActive}
                className={`relative inline-flex items-center gap-2 px-3.5 min-h-11 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? "bg-obsidian text-ink-on-dark border-obsidian"
                    : "bg-subtle text-ink-secondary border-control hover:border-accent hover:text-ink"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="topbar-preset-pill"
                    transition={{ type: "spring", stiffness: 440, damping: 34 }}
                    className="absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-accent-on-dark"
                    aria-hidden="true"
                  />
                )}
                <TelemetryBeacon
                  isActive={isActive}
                  isLoading={isActive && (isLoading || !isPresetReady)}
                  isReady={isActive && isPresetReady}
                  category={isActive && isPresetReady ? activePresetCategory : null}
                  onDarkSurface={isActive}
                  className="relative z-10"
                />
                <span className="relative z-10">{preset.location.name}</span>
              </button>
            );
          })}
        </nav>
      )}

      <motion.button
        ref={citiesButtonRef}
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={onOpenModal}
        aria-label="Open location selector dialog (Ctrl+K)"
        title="Choose city (Ctrl+K)"
        className="inline-flex items-center gap-1.5 px-3 min-h-11 rounded-lg border border-control bg-surface hover:border-accent text-ink hover:text-accent text-xs font-semibold transition-colors shrink-0"
      >
        <MapPin className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
        <span>Cities</span>
        <kbd className="hidden sm:inline-block font-mono bg-subtle border border-control px-1 py-0.2 rounded text-xs text-ink-muted">
          Ctrl+K
        </kbd>
      </motion.button>
    </div>
  );
}
