"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { ResolvedLocation, NaqiCategory } from "@/types/air-quality";
import { EVALUATOR_PRESETS, EvaluatorPreset } from "@/lib/presets";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import { BrandLogo } from "@/components/BrandLogo";
import { TopBarSearchBox } from "@/components/topbar/TopBarSearchBox";
import { PresetQuickSwitcher } from "@/components/topbar/PresetQuickSwitcher";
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

  const activeOptionId = isDropdownOpen && suggestions.length > 0 ? rawActiveOptionId : undefined;

  return (
    <header ref={headerRef} className="sm:sticky sm:top-0 z-40 border-b border-subtle bg-surface">
      <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            aria-label="Back to VayuPlan overview"
            className="inline-flex items-center gap-2.5 group rounded-lg pr-2 min-h-11"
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

        <TopBarSearchBox
          searchContainerRef={searchContainerRef}
          query={query}
          onQueryChange={setQuery}
          onKeyDown={handleKeyDown}
          onFocusInput={() => query.trim().length >= 2 && setIsDropdownOpen(true)}
          suggestions={suggestions}
          isSearching={isSearching}
          isDropdownOpen={isDropdownOpen}
          highlightedIndex={highlightedIndex}
          onHighlightIndex={setHighlightedIndex}
          activeOptionId={activeOptionId}
          onSelectSuggestion={selectSuggestion}
          isLocating={isLocating}
          isDisabled={isLoading}
          onUseMyLocation={handleUseMyLocation}
        />

        <PresetQuickSwitcher
          currentLocation={currentLocation}
          activePresetId={activePresetId}
          presets={presets}
          onSelectPreset={onSelectPreset}
          isLoading={isLoading}
          isPresetReady={isPresetReady}
          activePresetCategory={activePresetCategory}
          citiesButtonRef={citiesButtonRef ?? internalCitiesRef}
          onOpenModal={openModal}
        />
      </div>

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
          <div className="max-w-360 mx-auto flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-danger-icon shrink-0" aria-hidden="true" />
            <span>{geoError}</span>
            <button
              type="button"
              onClick={() => setGeoError(null)}
              className="ml-auto px-3.5 min-h-11 rounded-lg border border-danger bg-surface font-semibold text-danger hover:border-obsidian transition-colors shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
