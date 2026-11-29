import { AirQualitySnapshot, FallbackReason, HouseholdProfile } from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { ENUM_HUMAN_LABELS, sanitizeEnumLeaks } from "@/lib/ai/gemini-prompts";

/** Grounded response payload returned by `/api/assistant/chat`. */
export interface GroundedChatFallbackResult {
  answer: string;
  mode: "deterministic_fallback";
  fallbackReason: FallbackReason;
  citedMetrics: string[];
}

/** Builds the grounded prompt string for `/api/assistant/chat`. */
export function buildChatPrompt(
  sanitizedQuestion: string,
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  analytics: ComputedAnalytics
): string {
  const bestWindow = analytics.exposureWindows.bestOutdoorWindow;
  const altCommute = analytics.commuteImpact.recommendedAlternative;

  return `User question: "${sanitizedQuestion}"

Live context:
- City: ${snapshot.location.name}, ${snapshot.location.state}
- NAQI: ${snapshot.naqi} (${snapshot.category}), Dominant: ${snapshot.dominantPollutant}
- PM2.5: ${snapshot.pollutants.pm25} µg/m³
- Indoor PM2.5: ${analytics.indoorAir.estimatedIndoorPm25} µg/m³ (directive: ${
    ENUM_HUMAN_LABELS[analytics.indoorAir.ventilationDirective] || "Keep windows sealed"
  })
- Cleanest window: ${
    bestWindow
      ? `${bestWindow.startHour}:00–${bestWindow.endHour}:00 (${bestWindow.avgPm25} µg/m³)`
      : "None"
  }
- Commute: ${ENUM_HUMAN_LABELS[profile.currentCommuteMode] || profile.currentCommuteMode} (${
    profile.commuteDistanceKm
  } km), Mask: ${ENUM_HUMAN_LABELS[profile.maskType] || profile.maskType}
- Recommended switch: ${
    altCommute ? `${altCommute.label} (saves ${altCommute.monthlyCo2SavedKg} kg CO2/month)` : "None"
  }

Provide a concise (2-4 sentences), factual, and directly actionable answer citing these real numbers.`;
}

/** Collects grounded telemetry metric pills shown alongside Copilot replies. */
export function collectCitedMetrics(
  snapshot: AirQualitySnapshot,
  analytics: ComputedAnalytics
): string[] {
  const citedMetrics: string[] = [
    `Current NAQI: ${snapshot.naqi} (${snapshot.category})`,
    `PM2.5: ${snapshot.pollutants.pm25 ?? 0} µg/m³`,
    `Estimated Indoor PM2.5: ${analytics.indoorAir.estimatedIndoorPm25} µg/m³`,
  ];

  if (analytics.exposureWindows.bestOutdoorWindow) {
    const win = analytics.exposureWindows.bestOutdoorWindow;
    citedMetrics.push(
      `Cleanest daytime window: ${win.startHour}:00–${win.endHour}:00 (${win.avgPm25} µg/m³)`
    );
  }

  if (analytics.commuteImpact.recommendedAlternative) {
    const alt = analytics.commuteImpact.recommendedAlternative;
    citedMetrics.push(
      `Recommended transit switch: ${alt.label} (saves ${alt.monthlyCo2SavedKg} kg CO2/mo)`
    );
  }

  return citedMetrics;
}

/** Synthesizes an instant physics-grounded Copilot reply when live Gemini calls fail. */
export function buildDeterministicChatFallback(
  snapshot: AirQualitySnapshot,
  analytics: ComputedAnalytics,
  fallbackReason: FallbackReason,
  citedMetrics: string[]
): GroundedChatFallbackResult {
  const directive =
    ENUM_HUMAN_LABELS[analytics.indoorAir.ventilationDirective] || "Keep windows sealed";
  const rawAnswer = `Based on live measurements in ${snapshot.location.name}, the ambient NAQI is ${snapshot.naqi} (${snapshot.category}, dominant pollutant: ${snapshot.dominantPollutant.toUpperCase()}). Your estimated indoor PM2.5 is ${analytics.indoorAir.estimatedIndoorPm25} µg/m³ (${analytics.indoorAir.estimatedIndoorCategory}; directive: ${directive}). Upgrading to an N95 mask saves ${analytics.commuteImpact.maskUpgradeImpact.savedInhaledUg} µg of PM2.5 per commute round-trip.`;
  return {
    answer: sanitizeEnumLeaks(rawAnswer),
    mode: "deterministic_fallback",
    fallbackReason,
    citedMetrics,
  };
}
