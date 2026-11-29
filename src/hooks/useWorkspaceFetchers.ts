"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  ResolvedLocation,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { fetchJsonSafe } from "@/lib/http/fetch-json";

/** State and abort-safe async request helpers returned by `useWorkspaceFetchers`. */
export interface UseWorkspaceFetchersReturn {
  snapshot: AirQualitySnapshot | null;
  plan: AssistantPlanResponse | null;
  analytics: ComputedAnalytics | null;
  isTelemetryLoading: boolean;
  isPlanLoading: boolean;
  errorMessage: string | null;
  planError: string | null;
  loadTelemetry: (loc: ResolvedLocation) => Promise<AirQualitySnapshot | null>;
  loadPlan: (curSnapshot: AirQualitySnapshot, curProfile: HouseholdProfile) => Promise<void>;
  resetPlanOutputs: () => void;
}

/**
 * Manages abort-safe telemetry (`GET /api/air-quality`) and household plan
 * (`POST /api/assistant/plan`) requests so rapid city switches never apply stale responses.
 */
export function useWorkspaceFetchers(
  onAnnounce: (message: string) => void
): UseWorkspaceFetchersReturn {
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [plan, setPlan] = useState<AssistantPlanResponse | null>(null);
  const [analytics, setAnalytics] = useState<ComputedAnalytics | null>(null);
  const [isTelemetryLoading, setIsTelemetryLoading] = useState(true);
  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const activeTelemetryAbortRef = useRef<AbortController | null>(null);
  const activePlanAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeTelemetryAbortRef.current?.abort();
      activePlanAbortRef.current?.abort();
    };
  }, []);

  const resetPlanOutputs = useCallback(() => {
    setPlan(null);
    setAnalytics(null);
    setPlanError(null);
  }, []);

  const loadTelemetry = useCallback(
    async (loc: ResolvedLocation) => {
      activeTelemetryAbortRef.current?.abort();
      const controller = new AbortController();
      activeTelemetryAbortRef.current = controller;

      setIsTelemetryLoading(true);
      setErrorMessage(null);
      setPlanError(null);
      onAnnounce(`Fetching live air quality telemetry for ${loc.name}...`);

      try {
        const data = await fetchJsonSafe<AirQualitySnapshot>(
          `/api/air-quality?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(
            loc.name
          )}&state=${encodeURIComponent(loc.state)}`,
          { signal: controller.signal },
          "Failed to retrieve telemetry."
        );
        setSnapshot(data);
        onAnnounce(
          `Live air quality loaded for ${loc.name}. NAQI is ${data.naqi}, category ${data.category}.`
        );
        return data;
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return null;
        }
        const msg = (err as Error).message || "Atmospheric telemetry service unreachable.";
        setErrorMessage(msg);
        onAnnounce(`Error: ${msg}`);
        return null;
      } finally {
        if (activeTelemetryAbortRef.current === controller) {
          setIsTelemetryLoading(false);
        }
      }
    },
    [onAnnounce]
  );

  const loadPlan = useCallback(
    async (curSnapshot: AirQualitySnapshot, curProfile: HouseholdProfile) => {
      activePlanAbortRef.current?.abort();
      const controller = new AbortController();
      activePlanAbortRef.current = controller;

      setIsPlanLoading(true);
      setPlanError(null);
      onAnnounce("Updating personalized plan and environmental calculations...");

      try {
        const data = await fetchJsonSafe<{
          plan: AssistantPlanResponse;
          analytics: ComputedAnalytics;
        }>(
          "/api/assistant/plan",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ snapshot: curSnapshot, profile: curProfile }),
            signal: controller.signal,
          },
          "Plan generation encountered an issue."
        );
        setPlan(data.plan);
        setAnalytics(data.analytics);
        setPlanError(null);
        onAnnounce("Personalized air quality plan updated.");
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        const msg = (err as Error).message || "Unable to synthesize household plan.";
        setPlanError(msg);
        onAnnounce(`Plan update issue: ${msg}`);
      } finally {
        if (activePlanAbortRef.current === controller) {
          setIsPlanLoading(false);
        }
      }
    },
    [onAnnounce]
  );

  return {
    snapshot,
    plan,
    analytics,
    isTelemetryLoading,
    isPlanLoading,
    errorMessage,
    planError,
    loadTelemetry,
    loadPlan,
    resetPlanOutputs,
  };
}
