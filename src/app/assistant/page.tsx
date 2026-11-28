"use client";

import React, { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AirQualitySnapshot,
  AssistantPlanResponse,
  HouseholdProfile,
  ResolvedLocation,
} from "@/types/air-quality";
import { ComputedAnalytics } from "@/lib/ai/types";
import { EVALUATOR_PRESETS, EvaluatorPreset } from "@/lib/presets";
import { TopBar } from "@/components/TopBar";
import { AtmosphericLayer } from "@/components/AtmosphericLayer";
import { TelemetryHero } from "@/components/TelemetryHero";
import {
  TodaysSmartBrief,
  AnalyticalTabKey,
} from "@/components/TodaysSmartBrief";
import { HouseholdProfiler } from "@/components/HouseholdProfiler";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { GroundedChat, ChatMessage } from "@/components/GroundedChat";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import { AlertCircle, RefreshCw, Sparkles } from "lucide-react";

const STORAGE_KEY_LOCATION = "vayuplan_location";
const STORAGE_KEY_PROFILE = "vayuplan_profile";

function AssistantWorkspaceContent() {
  const searchParams = useSearchParams();
  const defaultPreset = EVALUATOR_PRESETS["delhi-commuter"];

  const [location, setLocation] = useState<ResolvedLocation>(
    defaultPreset.location
  );
  const [profile, setProfile] = useState<HouseholdProfile>(
    defaultPreset.profile
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    "delhi-commuter"
  );

  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [plan, setPlan] = useState<AssistantPlanResponse | null>(null);
  const [analytics, setAnalytics] = useState<ComputedAnalytics | null>(null);

  const [activeTab, setActiveTab] = useState<AnalyticalTabKey>("routine");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [copilotPrefill, setCopilotPrefill] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [isMobileCopilotOpen, setIsMobileCopilotOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const [isTelemetryLoading, setIsTelemetryLoading] = useState(true);
  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const workspaceShellRef = useRef<HTMLDivElement>(null);
  const activeTelemetryAbortRef = useRef<AbortController | null>(null);
  const activePlanAbortRef = useRef<AbortController | null>(null);
  const tabsSectionRef = useRef<HTMLDivElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDialogRef = useRef<HTMLDivElement>(null);
  const citiesButtonRef = useRef<HTMLButtonElement>(null);

  const handleTopBarHeightChange = useCallback((height: number) => {
    workspaceShellRef.current?.style.setProperty("--topbar-offset", `${height}px`);
  }, []);

  useEffect(() => {
    return () => {
      activeTelemetryAbortRef.current?.abort();
      activePlanAbortRef.current?.abort();
    };
  }, []);

  // Accessible mobile Copilot dialog: body scroll lock, initial focus, Tab trap & Escape restore
  useEffect(() => {
    if (!isMobileCopilotOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = setTimeout(() => {
      const dialog = mobileDialogRef.current;
      if (!dialog) return;
      const composer = dialog.querySelector<HTMLElement>(
        'textarea[aria-label="Ask VayuPlan a question"], input[type="text"]'
      );
      if (composer) {
        composer.focus();
      } else {
        dialog.focus();
      }
    }, 50);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileCopilotOpen(false);
        setTimeout(() => mobileTriggerRef.current?.focus(), 0);
        return;
      }

      if (e.key === "Tab" && mobileDialogRef.current) {
        const focusables = mobileDialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isMobileCopilotOpen]);

  const loadTelemetry = useCallback(async (loc: ResolvedLocation) => {
    if (activeTelemetryAbortRef.current) {
      activeTelemetryAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeTelemetryAbortRef.current = controller;

    setIsTelemetryLoading(true);
    setErrorMessage(null);
    setPlanError(null);
    setLiveAnnouncement(
      `Fetching live air quality telemetry for ${loc.name}...`
    );

    try {
      const res = await fetch(
        `/api/air-quality?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(
          loc.name
        )}&state=${encodeURIComponent(loc.state)}`,
        { signal: controller.signal }
      );

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to retrieve telemetry.");
      }

      const data: AirQualitySnapshot = await res.json();
      setSnapshot(data);
      setLiveAnnouncement(
        `Live air quality loaded for ${loc.name}. NAQI is ${data.naqi}, category ${data.category}.`
      );
      return data;
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return null;
      }
      const msg =
        (err as Error).message || "Atmospheric telemetry service unreachable.";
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
      if (activePlanAbortRef.current) {
        activePlanAbortRef.current.abort();
      }
      const controller = new AbortController();
      activePlanAbortRef.current = controller;

      setIsPlanLoading(true);
      setPlanError(null);
      setLiveAnnouncement(
        "Updating personalized plan and environmental calculations..."
      );

      try {
        const res = await fetch("/api/assistant/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            snapshot: curSnapshot,
            profile: curProfile,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(
            errData.error || "Plan generation encountered an issue."
          );
        }

        const data = await res.json();
        setPlan(data.plan);
        setAnalytics(data.analytics);
        setPlanError(null);
        setLiveAnnouncement("Personalized air quality plan updated.");
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
        const msg =
          (err as Error).message || "Unable to synthesize household plan.";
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

  // Hydrate initial location/profile from URL query params or localStorage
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

        try {
          localStorage.setItem(STORAGE_KEY_LOCATION, JSON.stringify(initialLoc));
          localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(initialProf));
        } catch {
          // Ignore storage quota issues
        }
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
            const parsedProf = JSON.parse(savedProf);
            if (parsedProf.persona && parsedProf.currentCommuteMode) {
              initialProf = parsedProf;
              setProfile(parsedProf);
            }
          }
        }
      } else {
        const savedLoc = localStorage.getItem(STORAGE_KEY_LOCATION);
        const savedProf = localStorage.getItem(STORAGE_KEY_PROFILE);

        if (savedLoc) {
          const parsed = JSON.parse(savedLoc);
          if (parsed.lat && parsed.lon && parsed.name) {
            initialLoc = parsed;
            setLocation(parsed);
            const matched = Object.values(EVALUATOR_PRESETS).find(
              (p) =>
                p.location.name.toLowerCase() === parsed.name.toLowerCase() ||
                (Math.abs(p.location.lat - parsed.lat) < 0.05 &&
                  Math.abs(p.location.lon - parsed.lon) < 0.05)
            );
            setActivePresetId(matched ? matched.id : null);
          } else {
            setActivePresetId("delhi-commuter");
          }
        } else {
          setActivePresetId("delhi-commuter");
        }

        if (savedProf) {
          const parsed = JSON.parse(savedProf);
          if (parsed.persona && parsed.currentCommuteMode) {
            initialProf = parsed;
            setProfile(parsed);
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
  }, [
    searchParamsKey,
    loadTelemetry,
    loadPlan,
    defaultPreset.location,
    defaultPreset.profile,
  ]);

  const handleSelectLocation = async (newLoc: ResolvedLocation) => {
    setLocation(newLoc);
    const matched = Object.values(EVALUATOR_PRESETS).find(
      (p) =>
        p.location.name.toLowerCase() === newLoc.name.toLowerCase() ||
        (Math.abs(p.location.lat - newLoc.lat) < 0.05 &&
          Math.abs(p.location.lon - newLoc.lon) < 0.05)
    );
    setActivePresetId(matched ? matched.id : null);
    setChatMessages([]);
    setPlan(null);
    setAnalytics(null);
    setPlanError(null);
    try {
      localStorage.setItem(STORAGE_KEY_LOCATION, JSON.stringify(newLoc));
    } catch {
      // Ignore quota error
    }

    const snap = await loadTelemetry(newLoc);
    if (snap) {
      loadPlan(snap, profile);
    }
  };

  const handleSelectPreset = async (preset: EvaluatorPreset) => {
    setLocation(preset.location);
    setProfile(preset.profile);
    setActivePresetId(preset.id);
    setChatMessages([]);
    setPlan(null);
    setAnalytics(null);
    setPlanError(null);

    try {
      localStorage.setItem(
        STORAGE_KEY_LOCATION,
        JSON.stringify(preset.location)
      );
      localStorage.setItem(
        STORAGE_KEY_PROFILE,
        JSON.stringify(preset.profile)
      );
    } catch {
      // Ignore quota error
    }

    const snap = await loadTelemetry(preset.location);
    if (snap) {
      loadPlan(snap, preset.profile);
    }
  };

  const handleChangeProfile = (updatedProfile: HouseholdProfile) => {
    setProfile(updatedProfile);
    setActivePresetId(null);
    try {
      localStorage.setItem(
        STORAGE_KEY_PROFILE,
        JSON.stringify(updatedProfile)
      );
    } catch {
      // Ignore quota error
    }
  };

  const handleApplyPlan = (nextProfile?: HouseholdProfile) => {
    const targetProfile = nextProfile ?? profile;
    if (snapshot) {
      loadPlan(snapshot, targetProfile);
    }
  };

  const handleRetryPlan = () => {
    if (snapshot) {
      loadPlan(snapshot, profile);
    }
  };

  const handleJumpToTab = (tab: AnalyticalTabKey) => {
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
  };

  const handleAskCopilot = (prompt: string) => {
    setCopilotPrefill((prev) => ({
      text: prompt,
      seq: (prev?.seq ?? 0) + 1,
    }));
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsMobileCopilotOpen(true);
    }
  };

  const isCityFullyReady =
    !isTelemetryLoading &&
    !isPlanLoading &&
    snapshot !== null &&
    plan !== null &&
    analytics !== null;

  const isBackgroundIsolated = isMobileCopilotOpen || isLocationModalOpen;

  return (
    <div
      ref={workspaceShellRef}
      className="relative min-h-screen flex flex-col bg-canvas text-ink overflow-x-clip"
    >
      <AtmosphericLayer
        category={snapshot?.category ?? null}
        variant="canvas"
        className="h-[340px] bottom-auto"
      />
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Background Workspace Shell isolated via inert + aria-hidden when modal/drawer opens */}
      <div
        data-testid="assistant-background-shell"
        inert={isBackgroundIsolated || undefined}
        aria-hidden={isBackgroundIsolated || undefined}
        className="relative flex-1 flex flex-col"
      >
        <TopBar
          currentLocation={location}
          onSelectLocation={handleSelectLocation}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          isLoading={isTelemetryLoading}
          activePresetCategory={snapshot?.category ?? null}
          isPresetReady={isCityFullyReady}
          onOpenLocationModal={() => setIsLocationModalOpen(true)}
          citiesButtonRef={citiesButtonRef}
          onHeaderHeightChange={handleTopBarHeightChange}
        />

        <main
          id="main-content"
          className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5"
        >
          {/* Single Top-Level Workspace Heading Before HouseholdProfiler (strict h1 -> h2 -> h3 DOM hierarchy) */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-[2rem] font-bold tracking-tight text-balance text-ink leading-tight">
              {location.name}, {location.state}
            </h1>
            <span className="font-mono tabular-nums text-xs text-ink-muted">
              {location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E · Air Intelligence
            </span>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-danger-surface border border-danger text-danger flex flex-wrap items-start justify-between gap-3 text-xs elevation-1"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="w-4 h-4 text-danger-icon shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-semibold block text-sm">
                    Telemetry Service Alert
                  </span>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadTelemetry(location)}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] bg-surface border border-danger hover:border-obsidian rounded-lg text-danger font-semibold shrink-0 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Collapsible Zero-Reflow Household Context Bar */}
          <HouseholdProfiler
            profile={profile}
            onChangeProfile={handleChangeProfile}
            onApplyPlan={handleApplyPlan}
            isPlanLoading={isPlanLoading}
          />

          {/* Two-Column AI-First Split Cockpit */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
            {/* Left Primary Intelligence Column */}
            <div className="min-w-0 space-y-6">
              <TelemetryHero
                snapshot={snapshot}
                isLoading={isTelemetryLoading}
                onRefresh={() => loadTelemetry(location)}
              />

              {snapshot ? (
                <TodaysSmartBrief
                  snapshot={snapshot}
                  profile={profile}
                  plan={plan}
                  analytics={analytics}
                  isPlanLoading={isPlanLoading}
                  planError={planError}
                  onRetryPlan={handleRetryPlan}
                  onJumpToTab={handleJumpToTab}
                  onAskCopilot={handleAskCopilot}
                />
              ) : (
                <div className="bg-surface border border-subtle rounded-xl p-6 elevation-1 animate-pulse space-y-4">
                  <div className="h-5 w-40 bg-subtle rounded" />
                  <div className="h-4 w-full bg-subtle rounded" />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="h-20 bg-subtle rounded-lg" />
                    <div className="h-20 bg-subtle rounded-lg" />
                    <div className="h-20 bg-subtle rounded-lg" />
                  </div>
                </div>
              )}

              {/* 3 Focused Analytical Tabs */}
              {snapshot && (
                <div ref={tabsSectionRef}>
                  <WorkspaceTabs
                    snapshot={snapshot}
                    profile={profile}
                    plan={plan}
                    analytics={analytics}
                    isPlanLoading={isPlanLoading}
                    planError={planError}
                    onRetryPlan={handleRetryPlan}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    onApplyProfile={(updated) => {
                      handleChangeProfile(updated);
                      handleApplyPlan(updated);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Right Persistent AI Copilot Rail (lg+ desktop viewports, dynamic TopBar offset) */}
            <aside
              aria-label="Ask VayuPlan AI Copilot"
              style={{ top: "calc(var(--topbar-offset, 76px) + 16px)" }}
              className="hidden lg:block sticky"
            >
              {snapshot ? (
                <GroundedChat
                  snapshot={snapshot}
                  profile={profile}
                  messages={chatMessages}
                  onMessagesChange={setChatMessages}
                  prefillRequest={copilotPrefill}
                  style={{
                    height: "calc(100vh - var(--topbar-offset, 76px) - 32px)",
                  }}
                />
              ) : (
                <div
                  style={{
                    height: "calc(100vh - var(--topbar-offset, 76px) - 32px)",
                  }}
                  className="bg-surface border border-subtle rounded-xl elevation-2 p-5 animate-pulse space-y-4"
                >
                  <div className="h-10 bg-subtle rounded-lg" />
                  <div className="h-24 bg-subtle rounded-lg" />
                  <div className="h-12 bg-subtle rounded-lg" />
                </div>
              )}
            </aside>
          </div>
        </main>

        {/* Mobile / Tablet Floating Copilot Trigger (<1024px) */}
        {snapshot && (
          <div className="lg:hidden fixed bottom-5 right-5 z-40">
            <motion.button
              whileTap={{ scale: 0.96 }}
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setIsMobileCopilotOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isMobileCopilotOpen}
              className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white px-5 min-h-[48px] text-sm font-semibold elevation-3 transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ask VayuPlan AI</span>
            </motion.button>
          </div>
        )}

        <footer className="border-t border-subtle bg-surface py-6 px-4 sm:px-6 lg:px-8 mt-10 text-xs text-ink-muted">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-ink">VayuPlan</span>
              <span aria-hidden="true">·</span>
              <span>CPCB NAQI Technical Reference</span>
              <span aria-hidden="true">·</span>
              <span>Informational guidance only, not medical advice</span>
            </div>

            <div className="text-xs text-ink-muted">
              Ground Station Telemetry via WAQI &amp; Open-Meteo CAMS · Grounded AI via Gemini
            </div>
          </div>
        </footer>
      </div>

      {/* Location Chooser Dialog mounted outside inert background shell */}
      <LocationChooserModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={handleSelectLocation}
        currentLocation={location}
        restoreFocusRef={citiesButtonRef}
      />

      {/* Mobile / Tablet Slide-Up Copilot Drawer (mounted outside inert background shell) */}
      <AnimatePresence>
        {isMobileCopilotOpen && snapshot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsMobileCopilotOpen(false);
                setTimeout(() => mobileTriggerRef.current?.focus(), 0);
              }
            }}
            className="lg:hidden fixed inset-0 z-50 bg-obsidian/55 flex items-end justify-center overscroll-contain"
          >
            <motion.div
              ref={mobileDialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Ask VayuPlan AI Copilot"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-2xl h-[85vh] rounded-t-2xl overflow-hidden elevation-3"
            >
              <GroundedChat
                snapshot={snapshot}
                profile={profile}
                messages={chatMessages}
                onMessagesChange={setChatMessages}
                prefillRequest={copilotPrefill}
                onCloseDrawer={() => {
                  setIsMobileCopilotOpen(false);
                  setTimeout(() => mobileTriggerRef.current?.focus(), 0);
                }}
                className="h-full rounded-none border-0 rounded-t-2xl"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas flex items-center justify-center p-8 text-sm text-ink-muted">
          Loading VayuPlan workspace...
        </div>
      }
    >
      <AssistantWorkspaceContent />
    </Suspense>
  );
}
