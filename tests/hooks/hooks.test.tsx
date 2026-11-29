import React, { useRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { useAnimatedNumber } from "@/hooks/useAnimatedNumber";
import { useDialogFocusTrap } from "@/hooks/useDialogFocusTrap";
import { useLocationSearch } from "@/hooks/useLocationSearch";
import { useAssistantWorkspace } from "@/hooks/useAssistantWorkspace";
import { EVALUATOR_PRESETS } from "@/lib/presets";
import type { AirQualitySnapshot, AssistantPlanResponse } from "@/types/air-quality";
import type { ComputedAnalytics } from "@/lib/ai/types";

let mockSearchParams = new URLSearchParams("");

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
}));

function FocusTrapHarness({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const { dialogRef, handleClose } = useDialogFocusTrap({
    isOpen,
    onClose,
    initialFocusRef: firstInputRef,
    restoreFocusRef: triggerRef,
    focusDelayMs: 0,
  });

  return (
    <div>
      <button ref={triggerRef} type="button">
        Open Modal
      </button>
      {isOpen && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Focus Trap Test">
          <input ref={firstInputRef} aria-label="First field" />
          <button type="button" onClick={handleClose}>
            Close Dialog
          </button>
        </div>
      )}
    </div>
  );
}

const sampleSnapshot: AirQualitySnapshot = {
  location: EVALUATOR_PRESETS["mumbai-family"].location,
  naqi: 92,
  dominantPollutant: "pm25",
  category: "Satisfactory",
  pollutants: { pm25: 54, pm10: 98, no2: 24, o3: 32, co: 0.7, so2: 8 },
  hourlyForecast: [
    {
      timeIso: "2026-11-29T09:00:00+05:30",
      pm25: 54,
      pm10: 98,
      estimatedNaqi: 92,
      category: "Satisfactory",
    },
  ],
  source: "Open-Meteo",
  stationName: "Bandra Kurla Complex",
  fetchedAt: "2026-11-29T03:30:00Z",
  isFallback: false,
  stationObservedAt: "2026-11-29T03:00:00Z",
  isDataDelayed: false,
  averagingBasis: "24h_rolling_cpcb",
};

const samplePlan: AssistantPlanResponse = {
  mode: "deterministic_fallback",
  summary: "Moderate coastal particulates today.",
  morningRoutine: [],
  afternoonRoutine: [],
  eveningRoutine: [],
  indoorHacks: [],
  sustainableAlternatives: [],
  disclaimer: "Informational only.",
};

const sampleAnalytics: ComputedAnalytics = {
  exposureWindows: {
    dayparts: {
      morning: {
        daypart: "morning",
        label: "Morning",
        hoursRange: "06:00–10:00",
        avgPm25: 54,
        maxNaqi: 92,
        dominantCategory: "Satisfactory",
        safetyStatus: "caution",
        advisory: "Moderate morning haze.",
        pointCount: 1,
      },
      afternoon: {
        daypart: "afternoon",
        label: "Afternoon",
        hoursRange: "11:00–15:00",
        avgPm25: 42,
        maxNaqi: 70,
        dominantCategory: "Satisfactory",
        safetyStatus: "safe",
        advisory: "Cleaner afternoon window.",
        pointCount: 0,
      },
      evening: {
        daypart: "evening",
        label: "Evening",
        hoursRange: "16:00–20:00",
        avgPm25: 50,
        maxNaqi: 83,
        dominantCategory: "Satisfactory",
        safetyStatus: "caution",
        advisory: "Normal evening precaution.",
        pointCount: 0,
      },
      night: {
        daypart: "night",
        label: "Night",
        hoursRange: "21:00–05:00",
        avgPm25: 58,
        maxNaqi: 97,
        dominantCategory: "Satisfactory",
        safetyStatus: "caution",
        advisory: "Moderate overnight particulate levels.",
        pointCount: 0,
      },
    },
    bestOutdoorWindow: null,
    worstSmogWindow: null,
    pm25ReductionPercent: 0,
    bestVentilationWindow: null,
    ventilationReason: "Standard airflow",
    forecastCount: 1,
  },
  commuteImpact: {
    roundTripKm: 16,
    currentMode: "carpool",
    outdoorPm25: 54,
    outdoorNaqi: 92,
    modes: [],
    recommendedAlternative: null,
    maskUpgradeImpact: {
      currentMask: "cloth",
      upgradedMask: "n95",
      currentInhaledUg: 20,
      upgradedInhaledUg: 5,
      savedInhaledUg: 15,
      percentSaved: 75,
      explanation: "Upgrade to N95",
    },
  },
  indoorAir: {
    outdoorPm25: 54,
    outdoorNaqi: 92,
    estimatedIndoorPm25: 32,
    estimatedIndoorNaqi: 54,
    estimatedIndoorCategory: "Satisfactory",
    ventilationDirective: "BRIEF_VENTILATION",
    ventilationAdvisory: "Moderate ventilation",
    interventions: [],
    estimatedRangeUgM3: { low: 24, high: 40 },
  },
};

describe("Custom Workspace & Accessibility Hooks", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage?.clear();
    mockSearchParams = new URLSearchParams("");
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = "";
  });

  describe("useAnimatedNumber", () => {
    it("snaps immediately to target value when prefers-reduced-motion is enabled", () => {
      vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
          ({
            matches: query.includes("prefers-reduced-motion"),
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as MediaQueryList
      );

      const { result, rerender } = renderHook(({ val }) => useAnimatedNumber(val), {
        initialProps: { val: 10 },
      });
      expect(result.current).toBe(10);

      rerender({ val: 145 });
      expect(result.current).toBe(145);
    });

    it("animates smoothly via requestAnimationFrame when motion is enabled", () => {
      vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
          ({
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as MediaQueryList
      );

      let frameCb: FrameRequestCallback | null = null;
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        frameCb = cb;
        return 1;
      });
      vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

      const { result, rerender } = renderHook(({ val }) => useAnimatedNumber(val, 200), {
        initialProps: { val: 0 },
      });
      rerender({ val: 100 });

      act(() => {
        frameCb?.(0);
      });
      act(() => {
        frameCb?.(250);
      });

      expect(result.current).toBe(100);
    });
  });

  describe("useDialogFocusTrap", () => {
    it("focuses initial element, traps Tab cycling, and dismisses on Escape", async () => {
      const onClose = vi.fn();
      render(<FocusTrapHarness isOpen onClose={onClose} />);

      const input = screen.getByLabelText("First field");
      const closeBtn = screen.getByRole("button", { name: "Close Dialog" });

      await waitFor(() => expect(document.activeElement).toBe(input));

      closeBtn.focus();
      fireEvent.keyDown(document, { key: "Tab" });
      expect(document.activeElement).toBe(input);

      input.focus();
      fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(closeBtn);

      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("useLocationSearch", () => {
    it("debounces query fetches and supports ArrowDown + Enter keyboard selection", async () => {
      vi.useFakeTimers();
      const onSelectLocation = vi.fn();
      const onAfterSelect = vi.fn();
      const jaipur = {
        name: "Jaipur",
        state: "Rajasthan",
        country: "India",
        lat: 26.9124,
        lon: 75.7873,
      };

      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ results: [jaipur] }), { status: 200 })
        );

      const { result } = renderHook(() =>
        useLocationSearch({ onSelectLocation, onAfterSelect, debounceMs: 150 })
      );

      act(() => {
        result.current.setQuery("Jaipur");
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(160);
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/locations?q=Jaipur",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
      expect(result.current.suggestions).toEqual([jaipur]);

      act(() => {
        result.current.handleKeyDown({
          key: "ArrowDown",
          preventDefault: vi.fn(),
        } as unknown as React.KeyboardEvent);
      });
      expect(result.current.highlightedIndex).toBe(0);

      act(() => {
        result.current.handleKeyDown({
          key: "Enter",
          preventDefault: vi.fn(),
        } as unknown as React.KeyboardEvent);
      });
      expect(onSelectLocation).toHaveBeenCalledWith(jaipur);
      expect(onAfterSelect).toHaveBeenCalledTimes(1);
    });

    it("surfaces permission-denied error when geolocation declines", () => {
      const originalGeo = navigator.geolocation;
      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: PositionCallback, errCb: PositionErrorCallback) => {
            errCb({ code: 1, message: "Denied" } as GeolocationPositionError);
          },
        },
      });

      const { result } = renderHook(() => useLocationSearch({ onSelectLocation: vi.fn() }));

      act(() => {
        result.current.handleUseMyLocation();
      });

      expect(result.current.geoError).toContain("Location permission denied");

      Object.defineProperty(navigator, "geolocation", {
        configurable: true,
        value: originalGeo,
      });
    });
  });

  describe("useAssistantWorkspace", () => {
    it("hydrates preset query params, aborts stale requests on rapid city switch, and tracks profile edits", async () => {
      mockSearchParams = new URLSearchParams("preset=mumbai-family");
      const capturedSignals: AbortSignal[] = [];

      vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
        const url = String(input);
        if (init?.signal) {
          capturedSignals.push(init.signal);
        }
        if (url.startsWith("/api/air-quality")) {
          return Promise.resolve(new Response(JSON.stringify(sampleSnapshot), { status: 200 }));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ plan: samplePlan, analytics: sampleAnalytics }), {
            status: 200,
          })
        );
      });

      const { result } = renderHook(() => useAssistantWorkspace());

      await waitFor(() => {
        expect(result.current.location.name).toBe("Mumbai");
        expect(result.current.activePresetId).toBe("mumbai-family");
      });

      // Trigger two overlapping preset selections cleanly
      await act(async () => {
        const first = result.current.handleSelectPreset(EVALUATOR_PRESETS["kolkata-senior"]);
        const second = result.current.handleSelectPreset(EVALUATOR_PRESETS["bengaluru-student"]);
        await Promise.all([first, second]);
      });

      expect(capturedSignals.some((s) => s.aborted)).toBe(true);
      expect(result.current.location.name).toBe("Bengaluru");

      act(() => {
        result.current.handleChangeProfile({
          ...result.current.profile,
          hasAirPurifier: true,
        });
      });

      expect(result.current.activePresetId).toBeNull();
      expect(result.current.profile.hasAirPurifier).toBe(true);
    });
  });
});
