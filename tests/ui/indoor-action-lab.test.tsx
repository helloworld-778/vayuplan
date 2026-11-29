import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { calculateIndoorPm25 } from "@/lib/calculators/indoor-air";
import { calculatePollutantSubIndex, getNaqiCategory } from "@/lib/aqi/naqi";
import { IndoorActionLab } from "@/components/IndoorActionLab";
import { AirQualitySnapshot, HouseholdProfile, AssistantPlanResponse } from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { optimizeExposureWindows } from "@/lib/calculators/exposure-windows";
import { analyzeCommuteImpact } from "@/lib/calculators/commute-impact";

const mockSnapshot: AirQualitySnapshot = {
  location: { name: "Mumbai", state: "Maharashtra", country: "India", lat: 19.07, lon: 72.87 },
  naqi: 220,
  dominantPollutant: "pm25",
  category: "Poor",
  pollutants: { pm25: 95, pm10: 160, no2: 55, o3: 30, co: 1100, so2: 18 },
  hourlyForecast: [],
  source: "CPCB",
  stationName: "Bandra, Mumbai",
  fetchedAt: "2026-11-20T10:00:00Z",
  isFallback: false,
  stationObservedAt: "2026-11-20T10:00:00Z",
  isDataDelayed: false,
};

const mockProfile: HouseholdProfile = {
  persona: "family_with_kids",
  hasRespiratorySensitivity: true,
  commuteDistanceKm: 6,
  currentCommuteMode: "carpool",
  maskType: "surgical",
  hasAirPurifier: true,
  windowsState: "cracked",
  usesIncenseOrSolidFuel: true,
};

const mockPlan: AssistantPlanResponse = {
  mode: "ai",
  summary: "Indoor air quality intervention plan.",
  morningRoutine: [],
  afternoonRoutine: [],
  eveningRoutine: [],
  indoorHacks: [
    {
      title: "Eliminate Agarbatti Smoke",
      timeframe: "Daily",
      action: "Avoid burning incense or dhoop sticks indoors.",
      whyMechanism: "Incense combustion emits ultra-fine particulate mass (>45 µg/m³).",
      directImpact: "Reduces indoor PM2.5 by up to 45 µg/m³.",
      effortLevel: "zero_cost",
    },
  ],
  sustainableAlternatives: [],
  disclaimer: "Indoor health guidance.",
};

const createMockAnalytics = (directive: "SEAL_WINDOWS" | "OPEN_WINDOWS"): ComputedAnalytics => ({
  exposureWindows: {
    dayparts: optimizeExposureWindows([], mockProfile).dayparts,
    bestOutdoorWindow: null,
    worstSmogWindow: null,
    pm25ReductionPercent: 30,
    bestVentilationWindow:
      directive === "OPEN_WINDOWS"
        ? {
            startTimeIso: "2026-11-20T13:00:00Z",
            endTimeIso: "2026-11-20T15:00:00Z",
            startHour: 13,
            endHour: 15,
            avgPm25: 35,
            avgNaqi: 75,
            category: "Satisfactory",
          }
        : null,
    ventilationReason: directive === "OPEN_WINDOWS" ? "Clean solar window" : "Heavy ambient smog",
    forecastCount: 24,
  },
  commuteImpact: analyzeCommuteImpact(mockProfile, 95, 220),
  indoorAir: {
    outdoorPm25: 95,
    outdoorNaqi: 220,
    estimatedIndoorPm25: directive === "SEAL_WINDOWS" ? 57 : 28,
    estimatedIndoorNaqi: directive === "SEAL_WINDOWS" ? 114 : 45,
    estimatedIndoorCategory: directive === "SEAL_WINDOWS" ? "Moderate" : "Good",
    estimatedRangeUgM3: {
      low: Math.round((directive === "SEAL_WINDOWS" ? 57 : 28) * 0.75),
      high: Math.round((directive === "SEAL_WINDOWS" ? 57 : 28) * 1.25),
    },
    ventilationDirective: directive,
    ventilationAdvisory:
      directive === "SEAL_WINDOWS"
        ? "Keep windows sealed to prevent infiltration of external smog."
        : "Air outside is clean. Open windows for 2 hours to aerate living spaces.",
    interventions: [
      {
        id: "add_purifier",
        title: "Operate HEPA Air Purifier",
        projectedIndoorPm25: 28.5,
        percentReduction: 50,
        pm25SavedUgM3: 28.5,
        explanation: "Active HEPA filtration captures fine particulate mass.",
      },
      {
        id: "stop_incense",
        title: "Eliminate Incense / Mosquito Coil",
        projectedIndoorPm25: 12.0,
        percentReduction: 79,
        pm25SavedUgM3: 45.0,
        explanation:
          "Extinguishing smoldering combustion eliminates 45 µg/m³ of internal emission.",
      },
    ],
  },
});

describe("IndoorActionLab Component", () => {
  it("renders outdoor vs. indoor PM2.5 comparison boxes", () => {
    const analytics = createMockAnalytics("SEAL_WINDOWS");
    render(
      <IndoorActionLab
        snapshot={mockSnapshot}
        profile={mockProfile}
        plan={mockPlan}
        analytics={analytics}
      />
    );

    // Ambient Outdoor
    expect(screen.getByText("Ambient Outdoor Atmosphere")).toBeInTheDocument();
    expect(screen.getByText("220")).toBeInTheDocument();
    expect(screen.getAllByText(/95 µg\/m³/).length).toBeGreaterThanOrEqual(1);

    // Estimated Indoor
    expect(screen.getByText("Estimated Indoor Microenvironment")).toBeInTheDocument();
    expect(screen.getByText("114")).toBeInTheDocument();
    expect(screen.getAllByText(/57 µg\/m³/).length).toBeGreaterThanOrEqual(1);
  });

  it("renders SEAL_WINDOWS directive banner when outdoor air is polluted", () => {
    const analytics = createMockAnalytics("SEAL_WINDOWS");
    render(
      <IndoorActionLab
        snapshot={mockSnapshot}
        profile={mockProfile}
        plan={mockPlan}
        analytics={analytics}
      />
    );

    expect(screen.getByText("Seal All External Windows & Balconies")).toBeInTheDocument();
    expect(screen.getByText(/Keep windows sealed to prevent infiltration/i)).toBeInTheDocument();
  });

  it("renders OPEN_WINDOWS directive banner when outdoor air is clean", () => {
    const cleanSnapshot: AirQualitySnapshot = {
      ...mockSnapshot,
      naqi: 45,
      category: "Good",
      pollutants: { ...mockSnapshot.pollutants, pm25: 25 },
    };
    const analytics = createMockAnalytics("OPEN_WINDOWS");

    render(
      <IndoorActionLab
        snapshot={cleanSnapshot}
        profile={mockProfile}
        plan={mockPlan}
        analytics={analytics}
      />
    );

    expect(screen.getByText("Open Windows for Natural Aeration")).toBeInTheDocument();
    expect(screen.getByText(/Air outside is clean. Open windows for 2 hours/i)).toBeInTheDocument();
    expect(screen.getByText("Optimal Aeration Window")).toBeInTheDocument();
  });

  it("renders what-if intervention simulator cards with quantified reductions", () => {
    const analytics = createMockAnalytics("SEAL_WINDOWS");
    render(
      <IndoorActionLab
        snapshot={mockSnapshot}
        profile={mockProfile}
        plan={mockPlan}
        analytics={analytics}
      />
    );

    expect(screen.getByText("Simulated Home Air Interventions")).toBeInTheDocument();
    expect(screen.getByText("Operate HEPA Air Purifier")).toBeInTheDocument();
    expect(screen.getByText("Eliminate Incense / Mosquito Coil")).toBeInTheDocument();
    expect(screen.getByText("45 µg/m³")).toBeInTheDocument();

    // Progressive disclosure: CSS .disclosure-grid starts closed (data-open="false", aria-hidden="true", inert) and opens cleanly
    const mechText = screen.getByText(/Active HEPA filtration captures fine particulate mass/i);
    const gridWrapper = mechText.closest(".disclosure-grid");
    expect(gridWrapper).toHaveAttribute("data-open", "false");
    expect(gridWrapper).toHaveAttribute("aria-hidden", "true");
    expect(gridWrapper).toHaveAttribute("inert");

    const toggles = screen.getAllByRole("button", { name: /why this works/i });
    expect(toggles[0]).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggles[0]);
    expect(toggles[0]).toHaveAttribute("aria-expanded", "true");
    expect(gridWrapper).toHaveAttribute("data-open", "true");
    expect(gridWrapper).toHaveAttribute("aria-hidden", "false");
    expect(gridWrapper).not.toHaveAttribute("inert");
  });

  it("recalculates live simulated indoor PM2.5/NAQI on toggle and triggers Apply to Profile or Reset Simulation", () => {
    const analytics = createMockAnalytics("SEAL_WINDOWS");
    const handleApplyProfile = vi.fn();

    render(
      <IndoorActionLab
        snapshot={mockSnapshot}
        profile={mockProfile}
        plan={mockPlan}
        analytics={analytics}
        onApplyProfile={handleApplyProfile}
      />
    );

    const expectedBaseline = calculateIndoorPm25(
      mockSnapshot.pollutants.pm25 ?? 0,
      mockProfile.windowsState,
      mockProfile.usesIncenseOrSolidFuel,
      mockProfile.hasAirPurifier
    );
    const expectedSealedNoIncense = calculateIndoorPm25(
      mockSnapshot.pollutants.pm25 ?? 0,
      "sealed",
      false,
      mockProfile.hasAirPurifier
    );

    const baselinePm25El = screen.getByTestId("simulated-indoor-pm25");
    expect(baselinePm25El).toHaveTextContent(`${expectedBaseline} µg/m³`);

    // Stop Incense / Coils + Seal All Windows -> drops simulated PM2.5 significantly
    fireEvent.click(screen.getByRole("button", { name: /Stop Incense \/ Coils/i }));
    fireEvent.click(screen.getByRole("button", { name: /Seal All Windows/i }));

    const expectedSealedNaqi = Math.round(
      calculatePollutantSubIndex("pm25", expectedSealedNoIncense) ?? 0
    );
    const expectedSealedCategory = getNaqiCategory(expectedSealedNaqi);

    expect(screen.getByTestId("simulated-indoor-pm25")).toHaveTextContent(
      `${expectedSealedNoIncense} µg/m³`
    );
    expect(expectedSealedNoIncense).toBeLessThan(expectedBaseline);
    expect(screen.getByTestId("simulated-indoor-naqi")).toHaveTextContent(
      `NAQI ${expectedSealedNaqi} · ${expectedSealedCategory}`
    );

    fireEvent.click(screen.getByRole("button", { name: /Apply to Profile/i }));
    expect(handleApplyProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        windowsState: "sealed",
        hasAirPurifier: true,
        usesIncenseOrSolidFuel: false,
      })
    );

    fireEvent.click(screen.getByRole("button", { name: /Reset Simulation/i }));
    expect(screen.getByTestId("simulated-indoor-pm25")).toHaveTextContent(
      `${expectedBaseline} µg/m³`
    );
  });
});
