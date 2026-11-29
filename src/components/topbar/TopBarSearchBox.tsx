"use client";

import React from "react";
import { motion } from "framer-motion";
import { Loader2, MapPin, Navigation, Search } from "lucide-react";
import { ResolvedLocation } from "@/types/air-quality";

/** Props for the inline TopBar city search combobox + GPS locate trigger. */
export interface TopBarSearchBoxProps {
  searchContainerRef: React.RefObject<HTMLDivElement | null>;
  query: string;
  onQueryChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onFocusInput: () => void;
  suggestions: ResolvedLocation[];
  isSearching: boolean;
  isDropdownOpen: boolean;
  highlightedIndex: number;
  onHighlightIndex: (idx: number) => void;
  activeOptionId: string | undefined;
  onSelectSuggestion: (loc: ResolvedLocation) => void;
  isLocating: boolean;
  isDisabled: boolean;
  onUseMyLocation: () => void;
}

/**
 * Search box with ARIA 1.2 combobox/listbox keyboard navigation and browser GPS button.
 */
export function TopBarSearchBox({
  searchContainerRef,
  query,
  onQueryChange,
  onKeyDown,
  onFocusInput,
  suggestions,
  isSearching,
  isDropdownOpen,
  highlightedIndex,
  onHighlightIndex,
  activeOptionId,
  onSelectSuggestion,
  isLocating,
  isDisabled,
  onUseMyLocation,
}: TopBarSearchBoxProps) {
  const hasResults = suggestions.length > 0;

  return (
    <div className="flex-1 min-w-60 max-w-md flex items-center gap-2">
      <div ref={searchContainerRef} className="relative flex-1">
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            role="combobox"
            aria-expanded={isDropdownOpen && hasResults}
            aria-autocomplete="list"
            aria-controls={isDropdownOpen && hasResults ? "location-results" : undefined}
            aria-activedescendant={activeOptionId}
            aria-label="Search Indian city or district"
            placeholder="Search Indian city (Delhi, Pune, Patna)..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={onFocusInput}
            className="w-full text-base sm:text-sm pl-9 pr-9 py-2 min-h-11 bg-subtle border border-control rounded-lg text-ink placeholder:text-ink-muted focus:bg-surface focus:border-accent transition-colors"
          />
          {isSearching && (
            <Loader2
              className="w-4 h-4 text-accent motion-safe:animate-spin absolute right-3 pointer-events-none"
              aria-hidden="true"
            />
          )}
        </div>

        {isDropdownOpen && hasResults && (
          <ul
            id="location-results"
            role="listbox"
            aria-label="Indian city search results"
            className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-control rounded-lg elevation-3 overflow-hidden z-50 max-h-64 overflow-y-auto vayu-scroll"
          >
            {suggestions.map((loc, idx) => (
              <li
                key={`${loc.lat}-${loc.lon}-${idx}`}
                id={`location-option-${idx}`}
                role="option"
                aria-selected={idx === highlightedIndex}
                onClick={() => onSelectSuggestion(loc)}
                onMouseEnter={() => onHighlightIndex(idx)}
                className={`px-3.5 py-2.5 min-h-11 cursor-pointer text-sm flex items-center justify-between transition-colors ${
                  idx === highlightedIndex
                    ? "bg-accent-wash text-ink"
                    : "text-ink-secondary hover:bg-canvas"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                  <span className="font-medium text-ink truncate">{loc.name}</span>
                  <span className="text-xs text-ink-muted truncate">({loc.state})</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-ink-muted ml-2 shrink-0">
                  {loc.lat.toFixed(2)}°, {loc.lon.toFixed(2)}°
                </span>
              </li>
            ))}
          </ul>
        )}

        {isDropdownOpen && !hasResults && !isSearching && (
          <div
            role="status"
            aria-live="polite"
            className="absolute left-0 right-0 top-full mt-1.5 bg-surface border border-control rounded-lg elevation-3 px-3.5 py-3 text-xs text-ink-muted z-50"
          >
            No Indian cities matched &ldquo;{query.trim()}&rdquo;. Try another city or district
            name.
          </div>
        )}
      </div>

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={onUseMyLocation}
        disabled={isLocating || isDisabled}
        aria-label="Use my current GPS location"
        title="Locate via GPS"
        className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3.5 min-h-11 min-w-11 border border-control bg-surface text-ink hover:border-accent hover:text-accent rounded-lg transition-colors disabled:opacity-55 shrink-0"
      >
        {isLocating ? (
          <Loader2 className="w-4 h-4 motion-safe:animate-spin text-accent" aria-hidden="true" />
        ) : (
          <Navigation className="w-4 h-4 text-accent" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">GPS</span>
      </motion.button>
    </div>
  );
}
