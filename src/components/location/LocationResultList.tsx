"use client";

import React from "react";
import { Check, MapPin } from "lucide-react";
import { ResolvedLocation } from "@/types/air-quality";
import { CURATED_CITIES } from "@/hooks/useLocationSearch";

/** Props for displaying live search results or the 10 curated Indian hubs inside `LocationChooserModal`. */
export interface LocationResultListProps {
  query: string;
  suggestions: ResolvedLocation[];
  isSearching: boolean;
  highlightedIndex: number;
  onHighlightIndex: (idx: number) => void;
  onSelect: (loc: ResolvedLocation) => void;
  isCurrent: (loc: ResolvedLocation) => boolean;
}

/**
 * Modal body rendering either accessible `role="listbox"` geocoding results or
 * quick-select curated Indian cities when search input is shorter than 2 characters.
 */
export function LocationResultList({
  query,
  suggestions,
  isSearching,
  highlightedIndex,
  onHighlightIndex,
  onSelect,
  isCurrent,
}: LocationResultListProps) {
  if (query.trim().length >= 2) {
    return (
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2.5">
          Search Results ({suggestions.length})
        </div>
        {suggestions.length > 0 ? (
          <ul
            id="modal-location-results"
            role="listbox"
            aria-label="Search result locations"
            className="space-y-1.5"
          >
            {suggestions.map((loc, idx) => {
              const active = isCurrent(loc);
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={`${loc.lat}-${loc.lon}-${idx}`}
                  id={`modal-location-option-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                  onClick={() => onSelect(loc)}
                  onMouseEnter={() => onHighlightIndex(idx)}
                  className={`p-3 min-h-11 rounded-lg border cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? "bg-accent-wash border-accent text-ink"
                      : isHighlighted
                        ? "bg-subtle border-control text-ink"
                        : "bg-surface border-control text-ink-secondary hover:border-accent hover:text-ink"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-ink text-sm truncate">{loc.name}</span>
                    <span className="text-xs text-ink-muted truncate">({loc.state}, India)</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-ink-muted">
                      {loc.lat.toFixed(2)}°, {loc.lon.toFixed(2)}°
                    </span>
                    {active && <Check className="w-4 h-4 text-accent" aria-hidden="true" />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : !isSearching ? (
          <div role="status" aria-live="polite" className="text-xs text-ink-muted py-6 text-center">
            No Indian cities matched &ldquo;{query.trim()}&rdquo;. Try another name.
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
        Curated Metropolitan Hubs (10 Cities)
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
        {CURATED_CITIES.map((city) => {
          const active = isCurrent(city);
          return (
            <button
              key={city.name}
              type="button"
              onClick={() => onSelect(city)}
              className={`p-3 min-h-11 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                active
                  ? "bg-accent-wash border-accent text-ink"
                  : "bg-surface border-control hover:border-accent text-ink-secondary hover:text-ink"
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold text-sm text-ink truncate">{city.name}</div>
                <div className="text-xs text-ink-muted truncate">{city.state}</div>
              </div>
              {active && <Check className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
