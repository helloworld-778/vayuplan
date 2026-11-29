import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import axe from "axe-core";
import GlobalError from "@/app/error";
import NotFound from "@/app/not-found";
import { LandingNav } from "@/components/landing/LandingNav";
import { HeroSection } from "@/components/landing/HeroSection";
import { ScenarioLaunchers } from "@/components/landing/ScenarioLaunchers";
import { TelemetryHero } from "@/components/TelemetryHero";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { GroundedChat } from "@/components/GroundedChat";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import type {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
} from "@/types/air-quality";
import type { ComputedAnalytics } from "@/lib/ai/types";

const mockSnapshot: AirQualitySnapshot = {
  location: {
    name: "New Delhi",
    state: "Delhi",
    country: "India",
    lat: 28.6139,
    lon: 77.209,
  },
  naqi: 248,
  dominantPollutant: "pm25",
  category: "Poor",
  pollutants: { pm25: 104, pm10: 192, no2: 46, o3: 38, co: 1.4, so2: 14 },
  hourlyForecast: [
    {
      timeIso: "2026-11-29T08:00:00+05:30",
      pm25: 120,
      pm10: 210,
      estimatedNaqi: 295,
      category: "Poor",
    },
    {
      timeIso: "2026-11-29T14:00:00+05:30",
      pm25: 62,
      pm10: 118,
      estimatedNaqi: 107,
      category: "Moderate",
    },
  ],
  source: "WAQI CPCB Station + Open-Meteo",
  stationName: "ITO CPCB Station, New Delhi",
  fetchedAt: "2026-11-29T03:30:00Z",
  isFallback: false,
  instantaneousNaqi: 268,
  averagingBasis: "24h_rolling_cpcb",
  stationObservedAt: "2026-11-29T03:00:00Z",
  isDataDelayed: false,
  stationDistanceKm: 1.4,
  pollutantSources: { pm25: "ground_station", pm10: "ground_station", no2: "cams_model" },
};

const mockProfile: HouseholdProfile = {
  persona: "commuter",
  hasRespiratorySensitivity: false,
  commuteDistanceKm: 14,
  currentCommuteMode: "petrol_car",
  maskType: "surgical",
  hasAirPurifier: false,
  windowsState: "cracked",
  usesIncenseOrSolidFuel: false,
};

const mockPlan: AssistantPlanResponse = {
  mode: "ai",
  summary: "High morning PM2.5 in New Delhi.",
  morningRoutine: [
    {
      title: "Delay Outdoor Jogging",
      timeframe: "06:00–10:00 IST",
      action: "Keep cardio workouts indoors this morning.",
      whyMechanism: "Boundary layer inversion traps combustion soot near ground level.",
      directImpact: "Avoids peak respiratory dose.",
      effortLevel: "zero_cost",
    },
  ],
  afternoonRoutine: [],
  eveningRoutine: [],
  indoorHacks: [],
  sustainableAlternatives: [],
  disclaimer: "Not medical advice.",
};

const mockAnalytics: ComputedAnalytics = {
  exposureWindows: {
    dayparts: {
      morning: {
        daypart: "morning",
        label: "Morning Rush",
        hoursRange: "06:00–10:00",
        avgPm25: 120,
        maxNaqi: 295,
        dominantCategory: "Poor",
        safetyStatus: "avoid_outdoors",
        advisory: "Stay indoors during morning thermal inversion.",
        pointCount: 1,
      },
      afternoon: {
        daypart: "afternoon",
        label: "Midday Dispersion",
        hoursRange: "11:00–15:00",
        avgPm25: 62,
        maxNaqi: 107,
        dominantCategory: "Moderate",
        safetyStatus: "caution",
        advisory: "Prefer brief errands during afternoon mixing.",
        pointCount: 1,
      },
      evening: {
        daypart: "evening",
        label: "Evening Commute",
        hoursRange: "16:00–20:00",
        avgPm25: 95,
        maxNaqi: 217,
        dominantCategory: "Poor",
        safetyStatus: "avoid_outdoors",
        advisory: "Use sealed cabin or N95 filtering.",
        pointCount: 0,
      },
      night: {
        daypart: "night",
        label: "Overnight Cooling",
        hoursRange: "21:00–05:00",
        avgPm25: 110,
        maxNaqi: 267,
        dominantCategory: "Poor",
        safetyStatus: "avoid_outdoors",
        advisory: "Keep residential windows sealed overnight.",
        pointCount: 0,
      },
    },
    bestOutdoorWindow: {
      startTimeIso: "2026-11-29T14:00:00+05:30",
      endTimeIso: "2026-11-29T16:00:00+05:30",
      startHour: 14,
      endHour: 16,
      avgPm25: 62,
      avgNaqi: 107,
      category: "Moderate",
    },
    worstSmogWindow: {
      startTimeIso: "2026-11-29T08:00:00+05:30",
      endTimeIso: "2026-11-29T10:00:00+05:30",
      startHour: 8,
      endHour: 10,
      avgPm25: 120,
      avgNaqi: 295,
      category: "Poor",
    },
    pm25ReductionPercent: 48,
    bestVentilationWindow: {
      startTimeIso: "2026-11-29T14:00:00+05:30",
      endTimeIso: "2026-11-29T16:00:00+05:30",
      startHour: 14,
      endHour: 16,
      avgPm25: 62,
      avgNaqi: 107,
      category: "Moderate",
    },
    ventilationReason: "Peak daytime convective mixing",
    forecastCount: 2,
  },
  commuteImpact: {
    roundTripKm: 28,
    currentMode: "petrol_car",
    outdoorPm25: 104,
    outdoorNaqi: 248,
    modes: [
      {
        mode: "petrol_car",
        label: "Solo Petrol Car",
        roundTripKm: 28,
        durationHours: 1.27,
        roundTripMinutes: 76,
        inhaledPm25Ug: 68,
        dailyCo2Grams: 3920,
        dailyPm25EmittedGrams: 1.26,
        deltaInhaledPm25Percent: 0,
        monthlyCo2SavedKg: 0,
        monthlyPm25SavedGrams: 0,
        healthAdvisory: "Use cabin recirculation.",
        isViableAlternative: false,
      },
    ],
    recommendedAlternative: null,
    maskUpgradeImpact: {
      currentMask: "surgical",
      upgradedMask: "n95",
      currentInhaledUg: 68,
      upgradedInhaledUg: 15,
      savedInhaledUg: 53,
      percentSaved: 78,
      explanation: "Tight-seal N95 cuts leakage.",
    },
  },
  indoorAir: {
    outdoorPm25: 104,
    outdoorNaqi: 248,
    estimatedIndoorPm25: 72,
    estimatedIndoorNaqi: 140,
    estimatedIndoorCategory: "Moderate",
    ventilationDirective: "SEAL_WINDOWS",
    ventilationAdvisory: "Keep windows closed until afternoon warming.",
    interventions: [],
    estimatedRangeUgM3: { low: 54, high: 90 },
  },
};

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe("Automated WCAG 2.1 AA Accessibility Audit (axe-core)", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockSnapshot), { status: 200 })
    );
  });

  it("LandingNav, HeroSection, and ScenarioLaunchers pass axe WCAG checks", async () => {
    const { container } = render(
      <div>
        <LandingNav />
        <main>
          <HeroSection />
          <ScenarioLaunchers />
        </main>
      </div>
    );
    await expectNoAxeViolations(container);
  });

  it("TelemetryHero, WorkspaceTabs, and GroundedChat pass axe WCAG checks", async () => {
    const { container } = render(
      <main>
        <h1>New Delhi Air Intelligence</h1>
        <TelemetryHero snapshot={mockSnapshot} isLoading={false} onRefresh={vi.fn()} />
        <WorkspaceTabs
          snapshot={mockSnapshot}
          profile={mockProfile}
          plan={mockPlan}
          analytics={mockAnalytics}
          isPlanLoading={false}
        />
        <GroundedChat snapshot={mockSnapshot} profile={mockProfile} />
      </main>
    );
    await expectNoAxeViolations(container);
  });

  it("LocationChooserModal passes axe WCAG checks when open", async () => {
    const { container } = render(
      <main>
        <h1>City Selector Host</h1>
        <LocationChooserModal
          isOpen
          onClose={vi.fn()}
          onSelectLocation={vi.fn()}
          currentLocation={mockSnapshot.location}
        />
      </main>
    );
    await expectNoAxeViolations(container);
  });

  it("GlobalError and NotFound recovery pages pass axe WCAG checks", async () => {
    const errRender = render(<GlobalError error={new Error("Boundary check")} reset={vi.fn()} />);
    await expectNoAxeViolations(errRender.container);
    errRender.unmount();

    const notFoundRender = render(<NotFound />);
    await expectNoAxeViolations(notFoundRender.container);
  });
});
