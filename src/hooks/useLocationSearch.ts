"use client";

import { useCallback, useEffect, useState } from "react";
import { ResolvedLocation } from "@/types/air-quality";
import { extractApiError } from "@/lib/http/fetch-json";
import { logger } from "@/lib/security/logger";

/**
 * Curated Indian metropolitan hubs displayed in quick location selectors.
 */
export const CURATED_CITIES: ResolvedLocation[] = [
  { name: "Delhi", state: "Delhi", country: "India", lat: 28.6139, lon: 77.209 },
  { name: "Mumbai", state: "Maharashtra", country: "India", lat: 19.076, lon: 72.8777 },
  { name: "Kolkata", state: "West Bengal", country: "India", lat: 22.5726, lon: 88.3639 },
  { name: "Bengaluru", state: "Karnataka", country: "India", lat: 12.9716, lon: 77.5946 },
  { name: "Jaipur", state: "Rajasthan", country: "India", lat: 26.9124, lon: 75.7873 },
  { name: "Lucknow", state: "Uttar Pradesh", country: "India", lat: 26.8467, lon: 80.9462 },
  { name: "Patna", state: "Bihar", country: "India", lat: 25.5941, lon: 85.1376 },
  { name: "Pune", state: "Maharashtra", country: "India", lat: 18.5204, lon: 73.8567 },
  { name: "Chennai", state: "Tamil Nadu", country: "India", lat: 13.0827, lon: 80.2707 },
  { name: "Ahmedabad", state: "Gujarat", country: "India", lat: 23.0225, lon: 72.5714 },
];

export interface UseLocationSearchOptions {
  /** Callback invoked when the user picks a city from search or GPS. */
  onSelectLocation: (loc: ResolvedLocation) => void;
  /** Optional lifecycle hook executed after a location is picked (e.g. closing modal). */
  onAfterSelect?: () => void;
  /** Debounce delay in ms before querying `/api/locations`. */
  debounceMs?: number;
  /** Prefix used when generating `aria-activedescendant` option DOM IDs. */
  optionIdPrefix?: string;
}

export interface UseLocationSearchReturn {
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  suggestions: ResolvedLocation[];
  isSearching: boolean;
  isDropdownOpen: boolean;
  setIsDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  highlightedIndex: number;
  setHighlightedIndex: React.Dispatch<React.SetStateAction<number>>;
  isLocating: boolean;
  geoError: string | null;
  setGeoError: React.Dispatch<React.SetStateAction<string | null>>;
  activeOptionId: string | undefined;
  selectSuggestion: (loc: ResolvedLocation) => void;
  handleUseMyLocation: () => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  resetSearch: () => void;
}

/**
 * Shared debounced Indian city search, GPS reverse-geocoding, and ARIA listbox
 * keyboard navigation hook used by both `TopBar` and `LocationChooserModal`.
 */
export function useLocationSearch({
  onSelectLocation,
  onAfterSelect,
  debounceMs = 280,
  optionIdPrefix = "location-option",
}: UseLocationSearchOptions): UseLocationSearchReturn {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ResolvedLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const resetSearch = useCallback(() => {
    setQuery("");
    setSuggestions([]);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    setGeoError(null);
  }, []);

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/locations?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data: { results?: ResolvedLocation[] } = await res.json();
          setSuggestions(data.results || []);
          setIsDropdownOpen(true);
          setHighlightedIndex(-1);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          logger.warn("[VayuPlan Locations]", {
            action: "search",
            error: err,
          });
        }
      } finally {
        setIsSearching(false);
      }
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, debounceMs]);

  const selectSuggestion = useCallback(
    (loc: ResolvedLocation) => {
      onSelectLocation(loc);
      setQuery("");
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
      onAfterSelect?.();
    },
    [onSelectLocation, onAfterSelect]
  );

  const handleUseMyLocation = useCallback(() => {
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
            const data: { location?: ResolvedLocation } = await res.json();
            if (data.location) {
              selectSuggestion(data.location);
            }
          } else {
            setGeoError(await extractApiError(res, "Coordinates outside India."));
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
  }, [selectSuggestion]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
        return;
      }
      if (suggestions.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      } else if (e.key === "Enter" && highlightedIndex >= 0) {
        e.preventDefault();
        selectSuggestion(suggestions[highlightedIndex]);
      }
    },
    [suggestions, highlightedIndex, selectSuggestion]
  );

  const activeOptionId =
    highlightedIndex >= 0 && suggestions[highlightedIndex]
      ? `${optionIdPrefix}-${highlightedIndex}`
      : undefined;

  return {
    query,
    setQuery,
    suggestions,
    isSearching,
    isDropdownOpen,
    setIsDropdownOpen,
    highlightedIndex,
    setHighlightedIndex,
    isLocating,
    geoError,
    setGeoError,
    activeOptionId,
    selectSuggestion,
    handleUseMyLocation,
    handleKeyDown,
    resetSearch,
  };
}
