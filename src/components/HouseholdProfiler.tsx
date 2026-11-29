"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { CommuteMode, HouseholdProfile } from "@/types/air-quality";
import {
  COMMUTE_MODE_OPTIONS,
  HOUSEHOLD_PERSONAS,
  MASK_OPTIONS,
  getHouseholdOptionLabel,
} from "@/lib/household-options";
import { EnvironmentalBadgeIcon } from "@/components/EnvironmentalBadgeIcon";
import { HouseholdDrawerFields } from "@/components/household/HouseholdDrawerFields";
import {
  SlidersHorizontal,
  HeartPulse,
  Check,
  RotateCcw,
  ChevronDown,
} from "lucide-react";

/** Props for the collapsible zero-reflow household exposure context control bar. */
export interface HouseholdProfilerProps {
  profile: HouseholdProfile;
  onChangeProfile: (updated: HouseholdProfile) => void;
  onApplyPlan: (nextProfile?: HouseholdProfile) => void;
  isPlanLoading: boolean;
}

/**
 * Compact context pill bar paired with a CSS-grid zero-reflow drawer for editing
 * household persona, cardiopulmonary sensitivity, commute mode, and indoor envelope state.
 */
export function HouseholdProfiler({
  profile,
  onChangeProfile,
  onApplyPlan,
  isPlanLoading,
}: HouseholdProfilerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [draft, setDraft] = useState<HouseholdProfile>(profile);

  useEffect(() => {
    setDraft(profile);
    setHasChanges(false);
  }, [profile]);

  const updateDraft = <K extends keyof HouseholdProfile>(
    field: K,
    value: HouseholdProfile[K]
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleChangeCommuteMode = (mode: CommuteMode) => {
    if (mode === "work_from_home") {
      setDraft((prev) => ({
        ...prev,
        currentCommuteMode: mode,
        commuteDistanceKm: 0,
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        currentCommuteMode: mode,
        commuteDistanceKm: prev.commuteDistanceKm === 0 ? 10 : prev.commuteDistanceKm,
      }));
    }
    setHasChanges(true);
  };

  const handleApply = () => {
    onChangeProfile(draft);
    setHasChanges(false);
    setIsExpanded(false);
    onApplyPlan(draft);
  };

  const handleReset = () => {
    setDraft(profile);
    setHasChanges(false);
  };

  const personaLabel = getHouseholdOptionLabel(HOUSEHOLD_PERSONAS, draft.persona);
  const commuteLabel = getHouseholdOptionLabel(
    COMMUTE_MODE_OPTIONS,
    draft.currentCommuteMode
  );
  const maskLabel = getHouseholdOptionLabel(MASK_OPTIONS, draft.maskType);

  return (
    <section
      aria-label="Household context and exposure controls"
      className="bg-surface border border-subtle rounded-xl elevation-1"
    >
      {/* Compact Household Context Bar */}
      <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink mr-1 shrink-0">
            <SlidersHorizontal
              className="w-3.5 h-3.5 text-ink-secondary"
              aria-hidden="true"
            />
            <span>Context</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded bg-subtle px-2.5 py-1 text-xs font-medium text-ink">
            {personaLabel}
            {draft.hasRespiratorySensitivity && (
              <HeartPulse
                role="img"
                aria-label="Respiratory sensitivity enabled"
                className="w-3.5 h-3.5 text-danger-icon"
              />
            )}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded bg-subtle px-2.5 py-1 text-xs text-ink-secondary">
            <EnvironmentalBadgeIcon kind={draft.currentCommuteMode} size="xs" />
            <span>{commuteLabel}</span>
            <span className="font-mono tabular-nums font-semibold text-ink">
              {draft.commuteDistanceKm} km
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded bg-subtle px-2.5 py-1 text-xs text-ink-secondary">
            <EnvironmentalBadgeIcon
              kind={draft.maskType === "n95" ? "mask_n95" : "mask_other"}
              tone={draft.maskType === "n95" ? "success" : "default"}
              size="xs"
            />
            <span>Mask: {maskLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded bg-subtle px-2.5 py-1 text-xs text-ink-secondary capitalize">
            <EnvironmentalBadgeIcon
              kind={
                draft.windowsState === "sealed"
                  ? "windows_sealed"
                  : draft.windowsState === "cracked"
                  ? "windows_cracked"
                  : "windows_open"
              }
              tone={draft.windowsState === "sealed" ? "accent" : "default"}
              size="xs"
            />
            <span>{draft.windowsState} windows</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded bg-subtle px-2.5 py-1 text-xs text-ink-secondary">
            <EnvironmentalBadgeIcon
              kind="purifier"
              tone={draft.hasAirPurifier ? "success" : "default"}
              size="xs"
            />
            <span>{draft.hasAirPurifier ? "HEPA On" : "No Purifier"}</span>
          </span>

          {draft.usesIncenseOrSolidFuel && (
            <span className="inline-flex items-center gap-1.5 rounded border bg-warning-surface border-warning text-warning font-medium px-2.5 py-1 text-xs">
              <EnvironmentalBadgeIcon kind="incense" tone="warning" size="xs" />
              <span>Incense Active</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasChanges && (
            <>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink px-3.5 min-h-[44px] rounded-lg border border-control bg-surface transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleApply}
                disabled={isPlanLoading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 min-h-[44px] rounded-lg bg-accent hover:bg-accent-hover text-white transition-colors disabled:opacity-55"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Apply Changes</span>
              </motion.button>
            </>
          )}

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            aria-expanded={isExpanded}
            aria-controls="household-context-drawer"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 min-h-[44px] rounded-lg border border-control bg-surface text-ink hover:border-accent transition-colors"
          >
            <span>{isExpanded ? "Close" : "Edit Context"}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-200 ${
                isExpanded ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </motion.button>
        </div>
      </div>

      {/* Zero-Reflow CSS Grid Collapsible Controls Drawer */}
      <div
        id="household-context-drawer"
        data-open={isExpanded ? "true" : "false"}
        aria-hidden={!isExpanded}
        inert={!isExpanded || undefined}
        className={`disclosure-grid bg-canvas rounded-b-xl ${
          isExpanded ? "border-t border-subtle" : ""
        }`}
      >
        <div className="disclosure-grid-inner">
          <HouseholdDrawerFields
            draft={draft}
            hasChanges={hasChanges}
            isPlanLoading={isPlanLoading}
            onUpdateField={updateDraft}
            onChangeCommuteMode={handleChangeCommuteMode}
            onReset={handleReset}
            onApply={handleApply}
          />
        </div>
      </div>
    </section>
  );
}
