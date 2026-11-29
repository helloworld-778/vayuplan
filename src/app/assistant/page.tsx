"use client";

import React, { useCallback, useRef, useState, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TopBar } from "@/components/TopBar";
import { AtmosphericLayer } from "@/components/AtmosphericLayer";
import { TelemetryHero } from "@/components/TelemetryHero";
import { TodaysSmartBrief } from "@/components/TodaysSmartBrief";
import { HouseholdProfiler } from "@/components/HouseholdProfiler";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { GroundedChat } from "@/components/GroundedChat";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import { useAssistantWorkspace } from "@/hooks/useAssistantWorkspace";
import { useDialogFocusTrap } from "@/hooks/useDialogFocusTrap";
import { AlertCircle, RefreshCw, Sparkles } from "lucide-react";

function AssistantWorkspaceContent() {
  const {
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
  } = useAssistantWorkspace();

  const [isMobileCopilotOpen, setIsMobileCopilotOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const workspaceShellRef = useRef<HTMLDivElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const citiesButtonRef = useRef<HTMLButtonElement>(null);

  const handleCloseMobileCopilot = useCallback(() => {
    setIsMobileCopilotOpen(false);
  }, []);

  const { dialogRef: mobileDialogRef, handleClose: closeMobileDrawerWithFocus } =
    useDialogFocusTrap({
      isOpen: isMobileCopilotOpen && Boolean(snapshot),
      onClose: handleCloseMobileCopilot,
      initialFocusSelector: 'textarea[aria-label="Ask VayuPlan a question"], input[type="text"]',
      fallbackFocusDialog: true,
      restoreFocusRef: mobileTriggerRef,
    });

  const handleTopBarHeightChange = useCallback((height: number) => {
    workspaceShellRef.current?.style.setProperty("--topbar-offset", `${height}px`);
  }, []);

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
                  onAskCopilot={(prompt) =>
                    handleAskCopilot(prompt, () => setIsMobileCopilotOpen(true))
                  }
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
                closeMobileDrawerWithFocus();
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
                onCloseDrawer={closeMobileDrawerWithFocus}
                className="h-full rounded-none border-0 rounded-t-2xl"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Primary `/assistant` client workspace wrapping content in a Suspense boundary
 * for `useSearchParams` hydration.
 */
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
