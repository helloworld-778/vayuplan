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
import {
  findMatchingPresetId,
  persistLocation,
  persistProfile,
  resolveInitialWorkspaceState,
} from "@/lib/workspace/hydration";
import { useWorkspaceFetchers } from "@/hooks/useWorkspaceFetchers";

/** State & handlers returned by `useAssistantWorkspace`. */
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
  copilotPrefill: { text: string; seq: number } | null;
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

  const [activeTab, setActiveTab] = useState<AnalyticalTabKey>("routine");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [copilotPrefill, setCopilotPrefill] = useState<{ text: string; seq: number } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const tabsSectionRef = useRef<HTMLDivElement>(null);

  const announce = useCallback((message: string) => {
    setLiveAnnouncement(message);
  }, []);

  const {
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
  } = useWorkspaceFetchers(announce);

  const searchParamsKey = searchParams.toString();

  useEffect(() => {
    const initial = resolveInitialWorkspaceState(searchParamsKey);
    setLocation(initial.location);
    setProfile(initial.profile);
    setActivePresetId(initial.activePresetId);

    loadTelemetry(initial.location).then((snap) => {
      if (snap) {
        loadPlan(snap, initial.profile);
      }
    });
  }, [searchParamsKey, loadTelemetry, loadPlan]);

  const handleSelectLocation = useCallback(
    async (newLoc: ResolvedLocation) => {
      setLocation(newLoc);
      setActivePresetId(findMatchingPresetId(newLoc));
      setChatMessages([]);
      resetPlanOutputs();
      persistLocation(newLoc);

      const snap = await loadTelemetry(newLoc);
      if (snap) {
        loadPlan(snap, profile);
      }
    },
    [loadTelemetry, loadPlan, resetPlanOutputs, profile]
  );

  const handleSelectPreset = useCallback(
    async (preset: EvaluatorPreset) => {
      setLocation(preset.location);
      setProfile(preset.profile);
      setActivePresetId(preset.id);
      setChatMessages([]);
      resetPlanOutputs();
      persistLocation(preset.location);
      persistProfile(preset.profile);

      const snap = await loadTelemetry(preset.location);
      if (snap) {
        loadPlan(snap, preset.profile);
      }
    },
    [loadTelemetry, loadPlan, resetPlanOutputs]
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
    setCopilotPrefill((prev) => ({ text: prompt, seq: (prev?.seq ?? 0) + 1 }));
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
