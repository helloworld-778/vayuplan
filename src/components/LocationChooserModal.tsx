"use client";

import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Navigation, Loader2, X, AlertCircle, Building2 } from "lucide-react";
import { ResolvedLocation } from "@/types/air-quality";
import { CURATED_CITIES, useLocationSearch } from "@/hooks/useLocationSearch";
import { useDialogFocusTrap } from "@/hooks/useDialogFocusTrap";
import { LocationResultList } from "@/components/location/LocationResultList";

export { CURATED_CITIES };

/** Props for the global `Ctrl+K` Indian city & GPS chooser modal dialog. */
export interface LocationChooserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLocation: (loc: ResolvedLocation) => void;
  currentLocation?: ResolvedLocation;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Accessible modal dialog for selecting an Indian city via live search,
 * browser GPS reverse geocoding, or the 10 curated metropolitan hubs.
 */
export function LocationChooserModal({
  isOpen,
  onClose,
  onSelectLocation,
  currentLocation,
  restoreFocusRef,
}: LocationChooserModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const { dialogRef, handleClose } = useDialogFocusTrap({
    isOpen,
    onClose,
    initialFocusRef: inputRef,
    restoreFocusRef,
  });

  const {
    query,
    setQuery,
    suggestions,
    isSearching,
    highlightedIndex,
    setHighlightedIndex,
    isLocating,
    geoError,
    activeOptionId: rawActiveOptionId,
    selectSuggestion,
    handleUseMyLocation,
    handleKeyDown,
    resetSearch,
  } = useLocationSearch({
    onSelectLocation,
    onAfterSelect: handleClose,
    debounceMs: 250,
    optionIdPrefix: "modal-location-option",
  });

  useEffect(() => {
    if (!isOpen) {
      resetSearch();
    }
  }, [isOpen, resetSearch]);

  const isCurrent = (loc: ResolvedLocation) =>
    Boolean(
      currentLocation &&
      (currentLocation.name.toLowerCase() === loc.name.toLowerCase() ||
        (Math.abs(currentLocation.lat - loc.lat) < 0.05 &&
          Math.abs(currentLocation.lon - loc.lon) < 0.05))
    );

  const showResults = query.trim().length >= 2 && suggestions.length > 0;
  const activeOptionId = showResults ? rawActiveOptionId : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-chooser-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            aria-hidden="true"
            className="fixed inset-0 bg-obsidian/70 backdrop-blur-sm"
          />

          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl rounded-2xl bg-surface border border-control elevation-3 overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-accent-wash text-accent flex items-center justify-center">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="location-chooser-title"
                    className="font-display font-bold text-lg text-balance text-ink"
                  >
                    Select City or District
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Access live CPCB ground monitors and CAMS forecasts across India
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close location chooser"
                className="min-w-11 min-h-11 rounded-lg border border-control flex items-center justify-center text-ink-secondary hover:text-ink hover:border-obsidian transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 border-b border-subtle space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    role="combobox"
                    aria-expanded={showResults}
                    aria-autocomplete="list"
                    aria-controls={showResults ? "modal-location-results" : undefined}
                    aria-activedescendant={activeOptionId}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search any Indian city, district, or pin (e.g. Pune, Patna)..."
                    aria-label="Search Indian city"
                    className="w-full text-base sm:text-sm pl-10 pr-9 py-2.5 min-h-11 bg-subtle border border-control rounded-lg text-ink placeholder:text-ink-muted focus:bg-surface focus:border-accent transition-colors"
                  />
                  {isSearching && (
                    <Loader2
                      className="w-4 h-4 text-accent motion-safe:animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                  aria-label="Use my current GPS coordinates"
                  title="Detect GPS location"
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-11 border border-control bg-surface hover:border-accent text-ink hover:text-accent font-semibold text-xs rounded-lg transition-colors shrink-0 disabled:opacity-55"
                >
                  {isLocating ? (
                    <Loader2
                      className="w-4 h-4 motion-safe:animate-spin text-accent"
                      aria-hidden="true"
                    />
                  ) : (
                    <Navigation className="w-4 h-4 text-accent" aria-hidden="true" />
                  )}
                  <span>GPS</span>
                </motion.button>
              </div>

              {geoError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-xs text-danger bg-danger-surface p-2.5 rounded-lg border border-danger"
                >
                  <AlertCircle className="w-4 h-4 text-danger-icon shrink-0" aria-hidden="true" />
                  <span>{geoError}</span>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 vayu-scroll">
              <LocationResultList
                query={query}
                suggestions={suggestions}
                isSearching={isSearching}
                highlightedIndex={highlightedIndex}
                onHighlightIndex={setHighlightedIndex}
                onSelect={selectSuggestion}
                isCurrent={isCurrent}
              />
            </div>

            <div className="px-5 py-3 bg-subtle border-t border-subtle flex items-center justify-between text-xs text-ink-muted">
              <span>
                Press{" "}
                <kbd className="font-mono bg-surface border border-control px-1.5 py-0.5 rounded text-xs text-ink">
                  Esc
                </kbd>{" "}
                to exit
              </span>
              <span>
                Press{" "}
                <kbd className="font-mono bg-surface border border-control px-1.5 py-0.5 rounded text-xs text-ink">
                  Ctrl+K
                </kbd>{" "}
                anywhere
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
