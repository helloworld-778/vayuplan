"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Search,
  MapPin,
  Navigation,
  Loader2,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { ResolvedLocation, NaqiCategory } from "@/types/air-quality";
import { EVALUATOR_PRESETS, EvaluatorPreset } from "@/lib/presets";
import { TelemetryBeacon } from "@/components/TelemetryBeacon";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import { BrandLogo } from "@/components/BrandLogo";
import { useLocationSearch } from "@/hooks/useLocationSearch";

/** Props for the persistent `/assistant` sticky top navigation bar. */
export interface TopBarProps {
  currentLocation?: ResolvedLocation;
  onSelectLocation: (loc: ResolvedLocation) => void;
  activePresetId?: string | null;
  onSelectPreset?: (preset: EvaluatorPreset) => void;
  isLoading: boolean;
  activePresetCategory?: NaqiCategory | null;
  isPresetReady?: boolean;
  onOpenLocationModal?: () => void;
  citiesButtonRef?: React.RefObject<HTMLButtonElement | null>;
  onHeaderHeightChange?: (height: number) => void;
}

/**
 * Sticky `/assistant` header bar providing navigation back to `/`, Indian city search
 * with keyboard navigation, GPS geolocation, evaluator presets, and `Ctrl+K` chooser.
 */
export function TopBar({
  currentLocation,
  onSelectLocation,
  activePresetId = null,
  onSelectPreset,
  isLoading,
  activePresetCategory = null,
  isPresetReady = false,
  onOpenLocationModal,
  citiesButtonRef,
  onHeaderHeightChange,
}: TopBarProps) {
  const [internalChooserOpen, setInternalChooserOpen] = useState(false);

  const headerRef = useRef<HTMLElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const internalCitiesRef = useRef<HTMLButtonElement>(null);
  const presets = Object.values(EVALUATOR_PRESETS);

  const {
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
    activeOptionId: rawActiveOptionId,
    selectSuggestion,
    handleUseMyLocation,
    handleKeyDown,
  } = useLocationSearch({
    onSelectLocation,
    debounceMs: 280,
    optionIdPrefix: "location-option",
  });

  const openModal = () => {
    if (onOpenLocationModal) {
      onOpenLocationModal();
    } else {
      setInternalChooserOpen(true);
    }
  };

  // Observe TopBar rendered height so sticky Copilot rail never collides across 1024-1366px wraps
  useEffect(() => {
    const el = headerRef.current;
    if (!el || !onHeaderHeightChange) return;

    const notify = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 0) {
        onHeaderHeightChange(Math.ceil(rect.height));
      }
    };

    notify();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(notify);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeaderHeightChange]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (onOpenLocationModal) {
          onOpenLocationModal();
        } else {
          setInternalChooserOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [onOpenLocationModal]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [setIsDropdownOpen]);

  const hasResults = suggestions.length > 0;
  const activeOptionId = isDropdownOpen ? rawActiveOptionId : undefined;

  return (
    <header
      ref={headerRef}
      className="sm:sticky sm:top-0 z-40 border-b border-subtle bg-surface"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand Link Back to Overview / */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            aria-label="Back to VayuPlan overview"
            className="inline-flex items-center gap-2.5 group rounded-lg pr-2 min-h-[44px]"
          >
            <BrandLogo
              size="md"
              decorative
              className="transition-transform duration-150 group-hover:scale-[1.03]"
            />
            <span className="flex flex-col">
              <span className="font-display font-bold text-lg leading-tight tracking-tight text-ink">
                VayuPlan
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted group-hover:text-accent transition-colors">
                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                <span>Overview</span>
              </span>
            </span>
          </Link>
        </div>

        {/* Center: Search Box + GPS */}
        <div className="flex-1 min-w-[240px] max-w-md flex items-center gap-2">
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
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => query.trim().length >= 2 && setIsDropdownOpen(true)}
                className="w-full text-base sm:text-sm pl-9 pr-9 py-2 min-h-[44px] bg-subtle border border-control rounded-lg text-ink placeholder:text-ink-muted focus:bg-surface focus:border-accent transition-colors"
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
                    onClick={() => selectSuggestion(loc)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`px-3.5 py-2.5 min-h-[44px] cursor-pointer text-sm flex items-center justify-between transition-colors ${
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
                No Indian cities matched &ldquo;{query.trim()}&rdquo;. Try another city or district name.
              </div>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={handleUseMyLocation}
            disabled={isLocating || isLoading}
            aria-label="Use my current GPS location"
            title="Locate via GPS"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3.5 min-h-[44px] min-w-[44px] border border-control bg-surface text-ink hover:border-accent hover:text-accent rounded-lg transition-colors disabled:opacity-55 shrink-0"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 motion-safe:animate-spin text-accent" aria-hidden="true" />
            ) : (
              <Navigation className="w-4 h-4 text-accent" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">GPS</span>
          </motion.button>
        </div>

        {/* Right: Quick-Switcher & Location Chooser Button */}
        <div className="w-full xl:w-auto flex flex-wrap lg:flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 xl:pb-0 scrollbar-none">
          {!activePresetId && currentLocation && (
            <div
              className="relative inline-flex items-center gap-2 px-3.5 min-h-[44px] rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 bg-obsidian text-ink-on-dark border-obsidian"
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
            <nav aria-label="Quick city and persona presets" className="inline-flex flex-wrap lg:flex-nowrap items-center gap-1.5">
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
                    className={`relative inline-flex items-center gap-2 px-3.5 min-h-[44px] rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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
            ref={citiesButtonRef ?? internalCitiesRef}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={openModal}
            aria-label="Open location selector dialog (Ctrl+K)"
            title="Choose city (Ctrl+K)"
            className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-control bg-surface hover:border-accent text-ink hover:text-accent text-xs font-semibold transition-colors shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Cities</span>
            <kbd className="hidden sm:inline-block font-mono bg-subtle border border-control px-1 py-0.2 rounded text-xs text-ink-muted">
              Ctrl+K
            </kbd>
          </motion.button>
        </div>
      </div>

      {/* Standalone fallback when TopBar is mounted outside assistant/page.tsx */}
      {!onOpenLocationModal && (
        <LocationChooserModal
          isOpen={internalChooserOpen}
          onClose={() => setInternalChooserOpen(false)}
          onSelectLocation={onSelectLocation}
          currentLocation={currentLocation}
          restoreFocusRef={internalCitiesRef}
        />
      )}

      {geoError && (
        <div
          role="alert"
          className="bg-danger-surface border-t border-danger px-4 sm:px-6 lg:px-8 py-2 text-xs text-danger"
        >
          <div className="max-w-[1440px] mx-auto flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-danger-icon shrink-0" aria-hidden="true" />
            <span>{geoError}</span>
            <button
              type="button"
              onClick={() => setGeoError(null)}
              className="ml-auto px-3.5 min-h-[44px] rounded-lg border border-danger bg-surface font-semibold text-danger hover:border-obsidian transition-colors shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
