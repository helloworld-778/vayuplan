import React from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NotFound from "@/app/not-found";
import { BrandLogo } from "@/components/BrandLogo";
import { ChatMessageItem, TypingDotsIndicator } from "@/components/chat/ChatMessageItem";
import { CommuteComparisonTable } from "@/components/commute/CommuteComparisonTable";
import { HouseholdDrawerFields } from "@/components/household/HouseholdDrawerFields";
import { HourlyTooltipCard } from "@/components/chart/HourlyTooltipCard";
import { MiniSoundingSparkline } from "@/components/landing/MiniSoundingSparkline";
import { ParticulateChamberPanel } from "@/components/indoor/ParticulateChamberPanel";
import { InterventionCardGrid } from "@/components/indoor/InterventionCardGrid";
import type { ModeEvaluation } from "@/lib/calculators/commute-impact";

const sampleModes: ModeEvaluation[] = [
  {
    mode: "petrol_car",
    label: "Solo Petrol Car",
    roundTripKm: 20,
    durationHours: 0.9,
    roundTripMinutes: 55,
    inhaledPm25Ug: 46,
    dailyCo2Grams: 2800,
    dailyPm25EmittedGrams: 0.9,
    deltaInhaledPm25Percent: 0,
    monthlyCo2SavedKg: 0,
    monthlyPm25SavedGrams: 0,
    healthAdvisory: "Keep recirculation mode active.",
    isViableAlternative: false,
  },
  {
    mode: "metro_transit",
    label: "Metro / Public Transit",
    roundTripKm: 20,
    durationHours: 0.88,
    roundTripMinutes: 53,
    inhaledPm25Ug: 29,
    dailyCo2Grams: 560,
    dailyPm25EmittedGrams: 0.1,
    deltaInhaledPm25Percent: -37,
    monthlyCo2SavedKg: 49,
    monthlyPm25SavedGrams: 17,
    healthAdvisory: "Filtered cabin lowers inhaled dose.",
    isViableAlternative: true,
  },
];

describe("Stage 11/12 Extracted UI Components", () => {
  it("renders accessible 404 NotFound page with navigation links", () => {
    render(<NotFound />);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("heading", { level: 1, name: "Page Not Found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open Air Quality Assistant/i })).toHaveAttribute(
      "href",
      "/assistant"
    );
    expect(screen.getByRole("link", { name: /Return Home/i })).toHaveAttribute("href", "/");
  });

  it("renders BrandLogo in decorative and standalone sizes without CLS shifts", () => {
    const { rerender } = render(<BrandLogo size="sm" decorative />);
    const decImg = document.querySelector("img");
    expect(decImg).toHaveAttribute("width", "28");
    expect(decImg).toHaveAttribute("height", "28");
    expect(decImg).toHaveAttribute("aria-hidden", "true");

    rerender(<BrandLogo size="md" decorative={false} />);
    const standalone = screen.getByRole("img", { name: "VayuPlan" });
    expect(standalone).toHaveAttribute("width", "36");
    expect(standalone).toHaveAttribute("height", "36");
  });

  it("renders ChatMessageItem user, markdown fallback response, cited pills, and TypingDotsIndicator", () => {
    render(
      <div>
        <TypingDotsIndicator shouldReduceMotion={false} />
        <ChatMessageItem
          shouldReduceMotion={false}
          message={{
            id: "u1",
            sender: "user",
            text: "Should I wear a mask today?",
            timestamp: "09:10 IST",
          }}
        />
        <ChatMessageItem
          shouldReduceMotion={true}
          message={{
            id: "a1",
            sender: "assistant",
            text: "Use an **N95 respirator**:\n- Avoid open cycling\n- Run indoor filtration",
            mode: "deterministic_fallback",
            fallbackReason: "quota_exceeded",
            citedMetrics: ["NAQI: 215", "PM2.5: 94 µg/m³"],
            timestamp: "09:11 IST",
          }}
        />
      </div>
    );

    expect(screen.getByText("Clearing the haze...")).toBeInTheDocument();
    expect(screen.getByText("Should I wear a mask today?")).toBeInTheDocument();
    expect(screen.getByText("Deterministic Physics Fallback")).toBeInTheDocument();
    expect(screen.getByText("N95 respirator")).toBeInTheDocument();
    expect(screen.getByText("Avoid open cycling")).toBeInTheDocument();
    expect(screen.getByText("NAQI: 215")).toBeInTheDocument();
  });

  it("renders CommuteComparisonTable and fires onSelectMode on row click", () => {
    const onSelectMode = vi.fn();
    render(
      <CommuteComparisonTable
        modes={sampleModes}
        roundTripKm={20}
        outdoorPm25={95}
        currentCommuteMode="petrol_car"
        recommendedMode="metro_transit"
        selectedMode={null}
        onSelectMode={onSelectMode}
      />
    );

    expect(screen.getByText("Indian Urban Transit Modes Compared")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Metro / Public Transit"));
    expect(onSelectMode).toHaveBeenCalledWith("metro_transit");
  });

  it("renders HouseholdDrawerFields and handles persona, mask, reset, and apply callbacks", () => {
    const onUpdateField = vi.fn();
    const onChangeCommuteMode = vi.fn();
    const onReset = vi.fn();
    const onApply = vi.fn();

    render(
      <HouseholdDrawerFields
        draft={{
          persona: "commuter",
          hasRespiratorySensitivity: false,
          commuteDistanceKm: 12,
          currentCommuteMode: "petrol_car",
          maskType: "surgical",
          hasAirPurifier: false,
          windowsState: "cracked",
          usesIncenseOrSolidFuel: false,
        }}
        hasChanges
        isPlanLoading={false}
        onUpdateField={onUpdateField}
        onChangeCommuteMode={onChangeCommuteMode}
        onReset={onReset}
        onApply={onApply}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Senior Citizen/i }));
    expect(onUpdateField).toHaveBeenCalledWith("persona", "senior_citizen");

    fireEvent.change(screen.getByLabelText("Transit Mask Type"), { target: { value: "n95" } });
    expect(onUpdateField).toHaveBeenCalledWith("maskType", "n95");

    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    fireEvent.click(screen.getByRole("button", { name: /Apply Changes/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("renders HourlyTooltipCard slope classification and MiniSoundingSparkline empty fallback", () => {
    const { rerender } = render(
      <div>
        <HourlyTooltipCard
          chartWidth={800}
          activeCoord={{
            x: 300,
            y: 90,
            pm25: 112.4,
            deltaPm25: 8.2,
            pm10: 185,
            naqi: 274,
            category: "Poor",
            hour: 8,
            timeIso: "2026-11-29T08:00:00+05:30",
          }}
        />
        <MiniSoundingSparkline forecast={[]} bestWindow={null} accentStroke="#0f766e" />
      </div>
    );

    expect(screen.getByText("08:00 IST")).toBeInTheDocument();
    expect(screen.getByText("112.4 µg/m³")).toBeInTheDocument();
    expect(screen.getByTestId("chart-tooltip-slope")).toHaveTextContent("+8.2 µg/m³/hr · Rising");
    expect(
      screen.getByText("Hourly forecast curve unavailable for this station.")
    ).toBeInTheDocument();

    rerender(
      <MiniSoundingSparkline
        forecast={[
          {
            timeIso: "2026-11-29T09:00:00+05:30",
            pm25: 42,
            pm10: 78,
            estimatedNaqi: 70,
            category: "Satisfactory",
          },
          {
            timeIso: "2026-11-29T10:00:00+05:30",
            pm25: 36,
            pm10: 66,
            estimatedNaqi: 60,
            category: "Satisfactory",
          },
        ]}
        bestWindow={null}
        accentStroke="#0f766e"
      />
    );
    expect(document.querySelector("svg")).toBeInTheDocument();
  });

  it("renders ParticulateChamberPanel and InterventionCardGrid controls", () => {
    const onToggleSealedWindows = vi.fn();
    const onTogglePurifier = vi.fn();
    const onToggleIncense = vi.fn();
    const onReset = vi.fn();
    const onApply = vi.fn();

    render(
      <div>
        <ParticulateChamberPanel
          outdoorPm25={140}
          baselineIndoorPm25={95}
          profileWindowsState="open"
          simWindows="sealed"
          simPurifier={true}
          simIncense={false}
          hasSimChanges
          simMetrics={{
            simulatedPm25: 22,
            simulatedNaqi: 37,
            simulatedCategory: "Good",
            deltaPm25: -73,
            reductionPercent: 77,
          }}
          onToggleSealedWindows={onToggleSealedWindows}
          onTogglePurifier={onTogglePurifier}
          onToggleIncense={onToggleIncense}
          onReset={onReset}
          onApply={onApply}
        />
        <InterventionCardGrid
          interventions={[
            {
              id: "add-hepa-purifier",
              title: "Deploy Portable HEPA Filter",
              projectedIndoorPm25: 24,
              pm25SavedUgM3: 71,
              percentReduction: 65,
              explanation: "Re-circulates room volume through H13 filter media.",
            },
          ]}
          indoorHacks={[
            {
              title: "Wet Mop Floor Surfaces",
              timeframe: "Evening",
              action: "Damp-wipe tiled surfaces before sleep.",
              whyMechanism: "Captures settled coarse road dust before resuspension.",
              directImpact: "Cuts nighttime resuspended PM10 indoors.",
              effortLevel: "zero_cost",
            },
          ]}
        />
      </div>
    );

    fireEvent.click(screen.getByRole("button", { name: /Seal All Windows/i }));
    fireEvent.click(screen.getByRole("button", { name: /HEPA Air Purifier/i }));
    fireEvent.click(screen.getByRole("button", { name: /Stop Incense/i }));
    fireEvent.click(screen.getByRole("button", { name: /Reset Simulation/i }));
    fireEvent.click(screen.getByRole("button", { name: /Apply to Profile/i }));

    expect(onToggleSealedWindows).toHaveBeenCalledTimes(1);
    expect(onTogglePurifier).toHaveBeenCalledTimes(1);
    expect(onToggleIncense).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Deploy Portable HEPA Filter")).toBeInTheDocument();
    expect(screen.getByText("-65%")).toBeInTheDocument();
    expect(screen.getByText("Wet Mop Floor Surfaces")).toBeInTheDocument();
  });
});
