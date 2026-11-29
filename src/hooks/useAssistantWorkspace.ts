"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  ResolvedLocation,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { EVALUATOR_PRESETS, EvaluatorPreset } from "@/lib/presets";
import { AnalyticalTabKey } from "@/components/TodaysSmartBrief";
import { ChatMessage } from "@/components/GroundedChat";
import { fetchJsonSafe } from "@/lib/http/fetch-json";

const STORAGE_KEY_LOCATION = "vayuplan_location";
const STORAGE_KEY_PROFILE = "vayuplan_profile";

function findMatchingPresetId(loc: ResolvedLocation): string | null {
  const matched = Object.values(EVALUATOR_PRESETS).find(
    (p) =>
      p.location.name.toLowerCase() === loc.name.toLowerCase() ||
      (Math.abs(p.location.lat - loc.lat) < 0.05 && Math.abs(p.location.lon - loc.lon) < 0.05)
  );
  return matched ? matched.id : null;
}

function persistLocation(loc: ResolvedLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY_LOCATION, JSON.stringify(loc));
  } catch {
    // Ignore storage quota issues
  }
}

function persistProfile(prof: HouseholdProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(prof));
  } catch {
    // Ignore storage quota issues
  }
}

export interface CopilotPrefillRequest {
  text: string;
  seq: number;
}

export interface UseAssistantWorkspaceReturn {
  location: ResolvedLocation;
  profile: HouseholdProfile;
  activePresetId: string | null;
  snapshot: AirQualitySnapshot | null;
  plan: AssistantPlanResponse | null;
  analytics: ComputedAnalytics | null;
  activeTab: AnalyticalTabKey;
  setActiveTab: React.Dispatch<React.SetStateAction<AnalyticalTabKey>>;
  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  copilotPrefill: CopilotPrefillRequest | null;
  isTelemetryLoading: boolean;
  isPlanLoading: boolean;
  errorMessage: string | null;
  planError: string | null;
  liveAnnouncement: string;
  isCityFullyReady: boolean;
  tabsSectionRef: React.RefObject<HTMLDivElement | null>;
  loadTelemetry: (loc: ResolvedLocation) => Promise<AirQualitySnapshot | null>;
  handleSelectLocation: (newLoc: ResolvedLocation) => Promise<void>;
  handleSelectPreset: (preset: EvaluatorPreset) => Promise<void>;
  handleChangeProfile: (updatedProfile: HouseholdProfile) => void;
  handleApplyPlan: (nextProfile?: HouseholdProfile) => void;
  handleRetryPlan: () => void;
  handleJumpToTab: (tab: AnalyticalTabKey) => void;
  handleAskCopilot: (prompt: string, onMobileOpen: () => void) => void;
}

/**
 * Orchestrates `/assistant` workspace state: URL/preset/`localStorage` hydration,
 * abort-safe air quality telemetry and household plan fetching, tab navigation,
 * and AI Copilot prefill dispatch.
 */
export function useAssistantWorkspace(): UseAssistantWorkspaceReturn {
  const searchParams = useSearchParams();
  const defaultPreset = EVALUATOR_PRESETS["delhi-commuter"];

  const [location, setLocation] = useState<ResolvedLocation>(defaultPreset.location);
  const [profile, setProfile] = useState<HouseholdProfile>(defaultPreset.profile);
  const [activePresetId, setActivePresetId] = useState<string | null>("delhi-commuter");

  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [plan, setPlan] = useState<AssistantPlanResponse | null>(null);
  const [analytics, setAnalytics] = useState<ComputedAnalytics | null>(null);

  const [activeTab, setActiveTab] = useState<AnalyticalTabKey>("routine");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [copilotPrefill, setCopilotPrefill] = useState<CopilotPrefillRequest | null>(null);

  const [isTelemetryLoading, setIsTelemetryLoading] = useState(true);
  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const activeTelemetryAbortRef = useRef<AbortController | null>(null);
  const activePlanAbortRef = useRef<AbortController | null>(null);
  const tabsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      activeTelemetryAbortRef.current?.abort();
      activePlanAbortRef.current?.abort();
    };
  }, []);

  const loadTelemetry = useCallback(async (loc: ResolvedLocation) => {
    activeTelemetryAbortRef.current?.abort();
    const controller = new AbortController();
    activeTelemetryAbortRef.current = controller;

    setIsTelemetryLoading(true);
    setErrorMessage(null);
    setPlanError(null);
    setLiveAnnouncement(`Fetching live air quality telemetry for ${loc.name}...`);

    try {
      const data = await fetchJsonSafe<AirQualitySnapshot>(
        `/api/air-quality?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(
          loc.name
        )}&state=${encodeURIComponent(loc.state)}`,
        { signal: controller.signal },
        "Failed to retrieve telemetry."
      );
      setSnapshot(data);
      setLiveAnnouncement(
        `Live air quality loaded for ${loc.name}. NAQI is ${data.naqi}, category ${data.category}.`
      );
      return data;
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return null;
      }
      const msg = (err as Error).message || "Atmospheric telemetry service unreachable.";
      setErrorMessage(msg);
      setLiveAnnouncement(`Error: ${msg}`);
      return null;
    } finally {
      if (activeTelemetryAbortRef.current === controller) {
        setIsTelemetryLoading(false);
      }
    }
  }, []);

  const loadPlan = useCallback(
    async (curSnapshot: AirQualitySnapshot, curProfile: HouseholdProfile) => {
      activePlanAbortRef.current?.abort();
      const controller = new AbortController();
      activePlanAbortRef.current = controller;

      setIsPlanLoading(true);
      setPlanError(null);
      setLiveAnnouncement("Updating personalized plan and environmental calculations...");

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
        setLiveAnnouncement("Personalized air quality plan updated.");
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        const msg = (err as Error).message || "Unable to synthesize household plan.";
        setPlanError(msg);
        setLiveAnnouncement(`Plan update issue: ${msg}`);
      } finally {
        if (activePlanAbortRef.current === controller) {
          setIsPlanLoading(false);
        }
      }
    },
    []
  );

  const searchParamsKey = searchParams.toString();

  // Hydrate initial location and household profile from URL query params or localStorage
  useEffect(() => {
    const params = new URLSearchParams(searchParamsKey);
    const presetParam = params.get("preset");
    const latParam = params.get("lat");
    const lonParam = params.get("lon");
    const nameParam = params.get("name");
    const stateParam = params.get("state");

    let initialLoc = defaultPreset.location;
    let initialProf = defaultPreset.profile;

    try {
      if (presetParam && presetParam in EVALUATOR_PRESETS) {
        const matched = EVALUATOR_PRESETS[presetParam];
        initialLoc = matched.location;
        initialProf = matched.profile;
        setLocation(initialLoc);
        setProfile(initialProf);
        setActivePresetId(matched.id);
        persistLocation(initialLoc);
        persistProfile(initialProf);
      } else if (latParam && lonParam && nameParam && nameParam.trim()) {
        const parsedLat = parseFloat(latParam);
        const parsedLon = parseFloat(lonParam);
        if (isFinite(parsedLat) && isFinite(parsedLon)) {
          initialLoc = {
            name: nameParam.trim(),
            state: stateParam?.trim() || "India",
            country: "India",
            lat: parsedLat,
            lon: parsedLon,
          };
          setLocation(initialLoc);
          setActivePresetId(null);

          const savedProf = localStorage.getItem(STORAGE_KEY_PROFILE);
          if (savedProf) {
            const parsedProf = JSON.parse(savedProf) as Partial<HouseholdProfile>;
            if (parsedProf.persona && parsedProf.currentCommuteMode) {
              initialProf = parsedProf as HouseholdProfile;
              setProfile(initialProf);
            }
          }
        }
      } else {
        const savedLoc = localStorage.getItem(STORAGE_KEY_LOCATION);
        const savedProf = localStorage.getItem(STORAGE_KEY_PROFILE);

        if (savedLoc) {
          const parsed = JSON.parse(savedLoc) as Partial<ResolvedLocation>;
          if (parsed.lat && parsed.lon && parsed.name) {
            initialLoc = parsed as ResolvedLocation;
            setLocation(initialLoc);
            setActivePresetId(findMatchingPresetId(initialLoc));
          } else {
            setActivePresetId("delhi-commuter");
          }
        } else {
          setActivePresetId("delhi-commuter");
        }

        if (savedProf) {
          const parsed = JSON.parse(savedProf) as Partial<HouseholdProfile>;
          if (parsed.persona && parsed.currentCommuteMode) {
            initialProf = parsed as HouseholdProfile;
            setProfile(initialProf);
          }
        }
      }
    } catch {
      setActivePresetId("delhi-commuter");
    }

    loadTelemetry(initialLoc).then((snap) => {
      if (snap) {
        loadPlan(snap, initialProf);
      }
    });
  }, [searchParamsKey, loadTelemetry, loadPlan, defaultPreset.location, defaultPreset.profile]);

  const handleSelectLocation = useCallback(
    async (newLoc: ResolvedLocation) => {
      setLocation(newLoc);
      setActivePresetId(findMatchingPresetId(newLoc));
      setChatMessages([]);
      setPlan(null);
      setAnalytics(null);
      setPlanError(null);
      persistLocation(newLoc);

      const snap = await loadTelemetry(newLoc);
      if (snap) {
        loadPlan(snap, profile);
      }
    },
    [loadTelemetry, loadPlan, profile]
  );

  const handleSelectPreset = useCallback(
    async (preset: EvaluatorPreset) => {
      setLocation(preset.location);
      setProfile(preset.profile);
      setActivePresetId(preset.id);
      setChatMessages([]);
      setPlan(null);
      setAnalytics(null);
      setPlanError(null);
      persistLocation(preset.location);
      persistProfile(preset.profile);

      const snap = await loadTelemetry(preset.location);
      if (snap) {
        loadPlan(snap, preset.profile);
      }
    },
    [loadTelemetry, loadPlan]
  );

  const handleChangeProfile = useCallback((updatedProfile: HouseholdProfile) => {
    setProfile(updatedProfile);
    setActivePresetId(null);
    persistProfile(updatedProfile);
  }, []);

  const handleApplyPlan = useCallback(
    (nextProfile?: HouseholdProfile) => {
      const targetProfile = nextProfile ?? profile;
      if (snapshot) {
        loadPlan(snapshot, targetProfile);
      }
    },
    [snapshot, profile, loadPlan]
  );

  const handleRetryPlan = useCallback(() => {
    if (snapshot) {
      loadPlan(snapshot, profile);
    }
  }, [snapshot, profile, loadPlan]);

  const handleJumpToTab = useCallback((tab: AnalyticalTabKey) => {
    setActiveTab(tab);
    if (typeof tabsSectionRef.current?.scrollIntoView === "function") {
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      tabsSectionRef.current.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, []);

  const handleAskCopilot = useCallback((prompt: string, onMobileOpen: () => void) => {
    setCopilotPrefill((prev) => ({
      text: prompt,
      seq: (prev?.seq ?? 0) + 1,
    }));
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      onMobileOpen();
    }
  }, []);

  const isCityFullyReady =
    !isTelemetryLoading &&
    !isPlanLoading &&
    snapshot !== null &&
    plan !== null &&
    analytics !== null;

  return {
    location,
    profile,
    activePresetId,
    snapshot,
    plan,
    analytics,
    activeTab,
    setActiveTab,
    chatMessages,
    setChatMessages,
    copilotPrefill,
    isTelemetryLoading,
    isPlanLoading,
    errorMessage,
    planError,
    liveAnnouncement,
    isCityFullyReady,
    tabsSectionRef,
    loadTelemetry,
    handleSelectLocation,
    handleSelectPreset,
    handleChangeProfile,
    handleApplyPlan,
    handleRetryPlan,
    handleJumpToTab,
    handleAskCopilot,
  };
}
