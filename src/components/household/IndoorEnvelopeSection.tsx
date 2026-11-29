"use client";

import React from "react";
import { Home } from "lucide-react";
import { HouseholdProfile, WindowsState } from "@/types/air-quality";
import { WINDOW_STATE_OPTIONS } from "@/lib/household-options";

/** Props for the indoor envelope and HEPA/incense configuration controls. */
export interface IndoorEnvelopeSectionProps {
  draft: HouseholdProfile;
  onUpdateField: <K extends keyof HouseholdProfile>(field: K, value: HouseholdProfile[K]) => void;
}

/**
 * Form subsection inside `HouseholdDrawerFields` controlling window sealing,
 * active HEPA purifier status, and indoor incense/solid-fuel sources.
 */
export function IndoorEnvelopeSection({ draft, onUpdateField }: IndoorEnvelopeSectionProps) {
  return (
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
            onChange={(e) => onUpdateField("windowsState", e.target.value as WindowsState)}
            className="w-full py-2 px-2.5 min-h-11 bg-subtle border border-control rounded-md text-base sm:text-xs text-ink font-medium focus:border-accent"
          >
            {WINDOW_STATE_OPTIONS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </div>

        <label className="bg-surface p-3.5 min-h-11 rounded-lg border border-subtle flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="text-xs font-semibold text-ink block">HEPA Air Purifier</span>
            <span className="text-xs text-ink-muted">Active indoor particle filtration</span>
          </div>
          <input
            type="checkbox"
            checked={draft.hasAirPurifier}
            onChange={(e) => onUpdateField("hasAirPurifier", e.target.checked)}
            className="w-5 h-5 accent-accent rounded cursor-pointer shrink-0"
          />
        </label>

        <label className="bg-surface p-3.5 min-h-11 rounded-lg border border-subtle flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="text-xs font-semibold text-ink block">Incense / Agarbatti / Coil</span>
            <span className="text-xs text-ink-muted">+45 µg/m³ internal combustion load</span>
          </div>
          <input
            type="checkbox"
            checked={draft.usesIncenseOrSolidFuel}
            onChange={(e) => onUpdateField("usesIncenseOrSolidFuel", e.target.checked)}
            className="w-5 h-5 accent-accent rounded cursor-pointer shrink-0"
          />
        </label>
      </div>
    </div>
  );
}
