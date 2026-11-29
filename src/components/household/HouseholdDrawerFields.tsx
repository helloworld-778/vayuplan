"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  CommuteMode,
  HouseholdProfile,
  MaskType,
  WindowsState,
} from "@/types/air-quality";
import {
  COMMUTE_MODE_OPTIONS,
  HOUSEHOLD_PERSONAS,
  MASK_OPTIONS,
  WINDOW_STATE_OPTIONS,
} from "@/lib/household-options";
import { HeartPulse, Car, Home, Check, RotateCcw } from "lucide-react";

/** Props for the expanded zero-reflow household configuration drawer form. */
export interface HouseholdDrawerFieldsProps {
  draft: HouseholdProfile;
  hasChanges: boolean;
  isPlanLoading: boolean;
  onUpdateField: <K extends keyof HouseholdProfile>(
    field: K,
    value: HouseholdProfile[K]
  ) => void;
  onChangeCommuteMode: (mode: CommuteMode) => void;
  onReset: () => void;
  onApply: () => void;
}

/**
 * Form field sections inside the collapsible `HouseholdProfiler` drawer covering
 * persona, respiratory sensitivity, commute parameters, indoor sealing, and actions.
 */
export function HouseholdDrawerFields({
  draft,
  hasChanges,
  isPlanLoading,
  onUpdateField,
  onChangeCommuteMode,
  onReset,
  onApply,
}: HouseholdDrawerFieldsProps) {
  return (
    <div className="p-5 sm:p-6 space-y-6">
      <h2 className="sr-only">Household Exposure Configuration</h2>

      {/* Persona Selection */}
      <div>
        <h3 className="text-xs font-semibold text-ink mb-2.5">
          Persona &amp; Activity Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {HOUSEHOLD_PERSONAS.map((p) => {
            const isSelected = draft.persona === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => onUpdateField("persona", p.value)}
                aria-pressed={isSelected}
                className={`p-3 min-h-[44px] rounded-lg border text-left transition-colors ${
                  isSelected
                    ? "bg-accent-wash border-accent text-ink"
                    : "bg-surface border-control hover:border-accent text-ink-secondary"
                }`}
              >
                <div className="text-sm font-semibold text-ink">{p.label}</div>
                <div className="text-xs text-ink-muted mt-0.5">{p.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Health Sensitivity Switch */}
      <div className="flex items-center justify-between gap-4 pt-5 border-t border-subtle">
        <div className="flex items-center gap-3">
          <HeartPulse className="w-5 h-5 text-danger-icon shrink-0" aria-hidden="true" />
          <div>
            <span className="text-sm font-semibold text-ink block">
              Cardiopulmonary &amp; Respiratory Sensitivity
            </span>
            <span className="text-xs text-ink-muted">
              Tightens outdoor safe thresholds for asthma, COPD, children, or older adults.
            </span>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.hasRespiratorySensitivity}
          aria-label="Cardiopulmonary and respiratory sensitivity"
          onClick={() =>
            onUpdateField("hasRespiratorySensitivity", !draft.hasRespiratorySensitivity)
          }
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-end px-1 rounded-lg shrink-0"
        >
          <span
            aria-hidden="true"
            className={`w-11 h-6 rounded-full transition-colors relative block ${
              draft.hasRespiratorySensitivity ? "bg-accent" : "bg-ink-muted"
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-surface absolute top-1 transition-transform ${
                draft.hasRespiratorySensitivity ? "left-6" : "left-1"
              }`}
            />
          </span>
        </button>
      </div>

      {/* Commute Parameters */}
      <div className="border-t border-subtle pt-5">
        <div className="flex items-center gap-2 mb-3">
          <Car className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-ink">
            Commute &amp; Transit Routine
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface p-3.5 rounded-lg border border-subtle">
            <div className="flex justify-between items-center mb-2">
              <label
                htmlFor="commute-distance-slider"
                className="text-xs font-medium text-ink-secondary"
              >
                One-Way Commute
              </label>
              <span className="font-mono tabular-nums font-bold text-sm text-ink">
                {draft.commuteDistanceKm} km
              </span>
            </div>
            <input
              id="commute-distance-slider"
              type="range"
              min="0"
              max="60"
              step="1"
              value={draft.commuteDistanceKm}
              disabled={draft.currentCommuteMode === "work_from_home"}
              onChange={(e) =>
                onUpdateField("commuteDistanceKm", parseInt(e.target.value, 10))
              }
              className="w-full min-h-[44px] accent-accent cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="flex justify-between text-xs text-ink-muted font-mono tabular-nums">
              <span>0 km</span>
              <span>30 km</span>
              <span>60 km</span>
            </div>
            {draft.currentCommuteMode === "work_from_home" && (
              <p className="text-xs text-ink-muted mt-1.5">
                Locked to 0 km for Remote / WFH schedule.
              </p>
            )}
          </div>

          <div className="bg-surface p-3.5 rounded-lg border border-subtle">
            <label
              htmlFor="commute-mode-select"
              className="text-xs font-medium text-ink-secondary block mb-1.5"
            >
              Primary Commute Mode
            </label>
            <select
              id="commute-mode-select"
              value={draft.currentCommuteMode}
              onChange={(e) => onChangeCommuteMode(e.target.value as CommuteMode)}
              className="w-full py-2 px-2.5 min-h-[44px] bg-subtle border border-control rounded-md text-base sm:text-xs text-ink font-medium focus:border-accent"
            >
              {COMMUTE_MODE_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-surface p-3.5 rounded-lg border border-subtle">
            <label
              htmlFor="mask-type-select"
              className="text-xs font-medium text-ink-secondary block mb-1.5"
            >
              Transit Mask Type
            </label>
            <select
              id="mask-type-select"
              value={draft.maskType}
              onChange={(e) => onUpdateField("maskType", e.target.value as MaskType)}
              className="w-full py-2 px-2.5 min-h-[44px] bg-subtle border border-control rounded-md text-base sm:text-xs text-ink font-medium focus:border-accent"
            >
              {MASK_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label} ({m.filtration} efficiency)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Indoor Environment */}
      <div className="border-t border-subtle pt-5">
        <div className="flex items-center gap-2 mb-3">
          <Home className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-ink">
            Indoor Building Envelope &amp; Air Habits
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface p-3.5 rounded-lg border border-subtle">
            <label
              htmlFor="window-state-select"
              className="text-xs font-medium text-ink-secondary block mb-1.5"
            >
              Window / Balcony Sealing
            </label>
            <select
              id="window-state-select"
              value={draft.windowsState}
              onChange={(e) =>
                onUpdateField("windowsState", e.target.value as WindowsState)
              }
              className="w-full py-2 px-2.5 min-h-[44px] bg-subtle border border-control rounded-md text-base sm:text-xs text-ink font-medium focus:border-accent"
            >
              {WINDOW_STATE_OPTIONS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <label className="bg-surface p-3.5 min-h-[44px] rounded-lg border border-subtle flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="text-xs font-semibold text-ink block">
                HEPA Air Purifier
              </span>
              <span className="text-xs text-ink-muted">
                Active indoor particle filtration
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.hasAirPurifier}
              onChange={(e) => onUpdateField("hasAirPurifier", e.target.checked)}
              className="w-5 h-5 accent-accent rounded cursor-pointer shrink-0"
            />
          </label>

          <label className="bg-surface p-3.5 min-h-[44px] rounded-lg border border-subtle flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="text-xs font-semibold text-ink block">
                Incense / Agarbatti / Coil
              </span>
              <span className="text-xs text-ink-muted">
                +45 µg/m³ internal combustion load
              </span>
            </div>
            <input
              type="checkbox"
              checked={draft.usesIncenseOrSolidFuel}
              onChange={(e) =>
                onUpdateField("usesIncenseOrSolidFuel", e.target.checked)
              }
              className="w-5 h-5 accent-accent rounded cursor-pointer shrink-0"
            />
          </label>
        </div>
      </div>

      {/* Bottom Apply / Reset Controls */}
      <div className="pt-4 border-t border-subtle flex flex-wrap items-center justify-end gap-2">
        {hasChanges && (
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink px-3.5 min-h-[44px] rounded-lg border border-control bg-surface transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </motion.button>
        )}

        <motion.button
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={onApply}
          disabled={isPlanLoading}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 min-h-[44px] rounded-lg bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-55"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Apply Changes</span>
        </motion.button>
      </div>
    </div>
  );
}
