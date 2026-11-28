"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  MapPin,
  Navigation,
  Loader2,
  X,
  Check,
  AlertCircle,
  Building2,
} from "lucide-react";
import { ResolvedLocation } from "@/types/air-quality";

export const CURATED_CITIES: ResolvedLocation[] = [
  {
    name: "Delhi",
    state: "Delhi",
    country: "India",
    lat: 28.6139,
    lon: 77.209,
  },
  {
    name: "Mumbai",
    state: "Maharashtra",
    country: "India",
    lat: 19.076,
    lon: 72.8777,
  },
  {
    name: "Kolkata",
    state: "West Bengal",
    country: "India",
    lat: 22.5726,
    lon: 88.3639,
  },
  {
    name: "Bengaluru",
    state: "Karnataka",
    country: "India",
    lat: 12.9716,
    lon: 77.5946,
  },
  {
    name: "Jaipur",
    state: "Rajasthan",
    country: "India",
    lat: 26.9124,
    lon: 75.7873,
  },
  {
    name: "Lucknow",
    state: "Uttar Pradesh",
    country: "India",
    lat: 26.8467,
    lon: 80.9462,
  },
  {
    name: "Patna",
    state: "Bihar",
    country: "India",
    lat: 25.5941,
    lon: 85.1376,
  },
  {
    name: "Pune",
    state: "Maharashtra",
    country: "India",
    lat: 18.5204,
    lon: 73.8567,
  },
  {
    name: "Chennai",
    state: "Tamil Nadu",
    country: "India",
    lat: 13.0827,
    lon: 80.2707,
  },
  {
    name: "Ahmedabad",
    state: "Gujarat",
    country: "India",
    lat: 23.0225,
    lon: 72.5714,
  },
];

interface LocationChooserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLocation: (loc: ResolvedLocation) => void;
  currentLocation?: ResolvedLocation;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

export function LocationChooserModal({
  isOpen,
  onClose,
  onSelectLocation,
  currentLocation,
  restoreFocusRef,
}: LocationChooserModalProps) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ResolvedLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    onClose();
    const target =
      restoreFocusRef?.current && document.contains(restoreFocusRef.current)
        ? restoreFocusRef.current
        : previousActiveRef.current && document.contains(previousActiveRef.current)
        ? previousActiveRef.current
        : null;
    if (target) {
      setTimeout(() => {
        target.focus();
      }, 0);
    }
  }, [onClose, restoreFocusRef]);

  // Body scroll lock, focus capture, and Tab/Escape handling
  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setSuggestions([]);
      setGeoError(null);
      setHighlightedIndex(-1);
      return;
    }

    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      previousActiveRef.current = document.activeElement;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timer);
    };
  }, [isOpen, handleClose]);

  // Debounced search
  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      setHighlightedIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/locations?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.results || []);
          setHighlightedIndex(-1);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.warn("Location search failed:", err);
        }
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }

    setIsLocating(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `/api/locations?lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`
          );
          if (res.ok) {
            const data = await res.json();
            if (data.location) {
              onSelectLocation(data.location);
              handleClose();
            }
          } else {
            const errJson = await res.json();
            setGeoError(errJson.error || "Coordinates outside India.");
          }
        } catch {
          setGeoError("Failed to resolve your GPS location.");
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) {
          setGeoError("Location permission denied. Please search by city name.");
        } else {
          setGeoError("Unable to retrieve GPS coordinates.");
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      e.preventDefault();
      const selected = suggestions[highlightedIndex];
      onSelectLocation(selected);
      handleClose();
    }
  };

  const isCurrent = (loc: ResolvedLocation) =>
    currentLocation &&
    (currentLocation.name.toLowerCase() === loc.name.toLowerCase() ||
      (Math.abs(currentLocation.lat - loc.lat) < 0.05 &&
        Math.abs(currentLocation.lon - loc.lon) < 0.05));

  const showResults = query.trim().length >= 2 && suggestions.length > 0;
  const activeOptionId =
    showResults && highlightedIndex >= 0 && suggestions[highlightedIndex]
      ? `modal-location-option-${highlightedIndex}`
      : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-chooser-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            aria-hidden="true"
            className="fixed inset-0 bg-obsidian/70 backdrop-blur-sm"
          />

          {/* Dialog Container */}
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl rounded-2xl bg-surface border border-control elevation-3 overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
          >
            {/* Header */}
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
                className="min-w-[44px] min-h-[44px] rounded-lg border border-control flex items-center justify-center text-ink-secondary hover:text-ink hover:border-obsidian transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Search & GPS Bar */}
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
                    onKeyDown={handleInputKeyDown}
                    placeholder="Search any Indian city, district, or pin (e.g. Pune, Patna)..."
                    aria-label="Search Indian city"
                    className="w-full text-base sm:text-sm pl-10 pr-9 py-2.5 min-h-[44px] bg-subtle border border-control rounded-lg text-ink placeholder:text-ink-muted focus:bg-surface focus:border-accent transition-colors"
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
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] border border-control bg-surface hover:border-accent text-ink hover:text-accent font-semibold text-xs rounded-lg transition-colors shrink-0 disabled:opacity-55"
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

            {/* Body: Search Results or 10 Curated Cities */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 vayu-scroll">
              {query.trim().length >= 2 ? (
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
                        const active = Boolean(isCurrent(loc));
                        const isHighlighted = idx === highlightedIndex;
                        return (
                          <li
                            key={`${loc.lat}-${loc.lon}-${idx}`}
                            id={`modal-location-option-${idx}`}
                            role="option"
                            aria-selected={isHighlighted}
                            onClick={() => {
                              onSelectLocation(loc);
                              handleClose();
                            }}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            className={`p-3 min-h-[44px] rounded-lg border cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                              active
                                ? "bg-accent-wash border-accent text-ink"
                                : isHighlighted
                                ? "bg-subtle border-control text-ink"
                                : "bg-surface border-control text-ink-secondary hover:border-accent hover:text-ink"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MapPin
                                className="w-4 h-4 text-accent shrink-0"
                                aria-hidden="true"
                              />
                              <span className="font-semibold text-ink text-sm truncate">
                                {loc.name}
                              </span>
                              <span className="text-xs text-ink-muted truncate">
                                ({loc.state}, India)
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono tabular-nums text-ink-muted">
                                {loc.lat.toFixed(2)}°, {loc.lon.toFixed(2)}°
                              </span>
                              {active && (
                                <Check
                                  className="w-4 h-4 text-accent"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : !isSearching ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="text-xs text-ink-muted py-6 text-center"
                    >
                      No Indian cities matched &ldquo;{query.trim()}&rdquo;. Try another name.
                    </div>
                  ) : null}
                </div>
              ) : (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
                    Curated Metropolitan Hubs (10 Cities)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                    {CURATED_CITIES.map((city) => {
                      const active = Boolean(isCurrent(city));
                      return (
                        <button
                          key={city.name}
                          type="button"
                          onClick={() => {
                            onSelectLocation(city);
                            handleClose();
                          }}
                          className={`p-3 min-h-[44px] rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? "bg-accent-wash border-accent text-ink"
                              : "bg-surface border-control hover:border-accent text-ink-secondary hover:text-ink"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-ink truncate">
                              {city.name}
                            </div>
                            <div className="text-xs text-ink-muted truncate">
                              {city.state}
                            </div>
                          </div>
                          {active && (
                            <Check
                              className="w-4 h-4 text-accent shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer with Keyboard Shortcut Note */}
            <div className="px-5 py-3 bg-subtle border-t border-subtle flex items-center justify-between text-xs text-ink-muted">
              <span>Press <kbd className="font-mono bg-surface border border-control px-1.5 py-0.5 rounded text-xs text-ink">Esc</kbd> to exit</span>
              <span>Press <kbd className="font-mono bg-surface border border-control px-1.5 py-0.5 rounded text-xs text-ink">Ctrl+K</kbd> anywhere</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
