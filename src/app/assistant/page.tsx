"use client";

import React, { useCallback, useRef, useState, Suspense } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { AtmosphericLayer } from "@/components/AtmosphericLayer";
import { TelemetryHero } from "@/components/TelemetryHero";
import { TodaysSmartBrief } from "@/components/TodaysSmartBrief";
import { HouseholdProfiler } from "@/components/HouseholdProfiler";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { LocationChooserModal } from "@/components/LocationChooserModal";
import { MobileCopilotDrawer } from "@/components/MobileCopilotDrawer";
import { DesktopCopilotRail } from "@/components/DesktopCopilotRail";
import { WorkspaceAlertBanner } from "@/components/WorkspaceAlertBanner";
import { WorkspaceFooter } from "@/components/WorkspaceFooter";
import { useAssistantWorkspace } from "@/hooks/useAssistantWorkspace";
import { useDialogFocusTrap } from "@/hooks/useDialogFocusTrap";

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
        className="h-85 bottom-auto"
      />
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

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
          className="flex-1 max-w-360 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-[2rem] font-bold tracking-tight text-balance text-ink leading-tight">
              {location.name}, {location.state}
            </h1>
            <span className="font-mono tabular-nums text-xs text-ink-muted">
              {location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E · Air Intelligence
            </span>
          </div>

          {errorMessage && (
            <WorkspaceAlertBanner message={errorMessage} onRetry={() => loadTelemetry(location)} />
          )}

          <HouseholdProfiler
            profile={profile}
            onChangeProfile={handleChangeProfile}
            onApplyPlan={handleApplyPlan}
            isPlanLoading={isPlanLoading}
          />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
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

            <DesktopCopilotRail
              snapshot={snapshot}
              profile={profile}
              messages={chatMessages}
              onMessagesChange={setChatMessages}
              prefillRequest={copilotPrefill}
            />
          </div>
        </main>

        {snapshot && (
          <div className="lg:hidden fixed bottom-5 right-5 z-40">
            <motion.button
              whileTap={{ scale: 0.96 }}
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setIsMobileCopilotOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isMobileCopilotOpen}
              className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white px-5 min-h-12 text-sm font-semibold elevation-3 transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ask VayuPlan AI</span>
            </motion.button>
          </div>
        )}

        <WorkspaceFooter />
      </div>

      <LocationChooserModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={handleSelectLocation}
        currentLocation={location}
        restoreFocusRef={citiesButtonRef}
      />

      <MobileCopilotDrawer
        isOpen={isMobileCopilotOpen}
        snapshot={snapshot}
        profile={profile}
        messages={chatMessages}
        onMessagesChange={setChatMessages}
        prefillRequest={copilotPrefill}
        dialogRef={mobileDialogRef}
        onClose={closeMobileDrawerWithFocus}
      />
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
