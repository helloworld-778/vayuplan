"use client";

import React from "react";
import { AirQualitySnapshot, HouseholdProfile } from "@/types/air-quality";
import { ChatMessage, GroundedChat } from "@/components/GroundedChat";

/** Props for the sticky desktop Ask VayuPlan AI Copilot column. */
export interface DesktopCopilotRailProps {
  snapshot: AirQualitySnapshot | null;
  profile: HouseholdProfile;
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  prefillRequest: { text: string; seq: number } | null;
}

/**
 * Sticky desktop right-hand rail housing the grounded Ask VayuPlan Copilot or its
 * accessible skeleton placeholder while initial telemetry loads.
 */
export function DesktopCopilotRail({
  snapshot,
  profile,
  messages,
  onMessagesChange,
  prefillRequest,
}: DesktopCopilotRailProps) {
  return (
    <aside
      aria-label="Ask VayuPlan AI Copilot"
      style={{ top: "calc(var(--topbar-offset, 76px) + 16px)" }}
      className="hidden lg:block sticky"
    >
      {snapshot ? (
        <GroundedChat
          snapshot={snapshot}
          profile={profile}
          messages={messages}
          onMessagesChange={onMessagesChange}
          prefillRequest={prefillRequest}
          style={{ height: "calc(100vh - var(--topbar-offset, 76px) - 32px)" }}
        />
      ) : (
        <div
          style={{ height: "calc(100vh - var(--topbar-offset, 76px) - 32px)" }}
          className="bg-surface border border-subtle rounded-xl elevation-2 p-5 animate-pulse space-y-4"
        >
          <div className="h-10 bg-subtle rounded-lg" />
          <div className="h-24 bg-subtle rounded-lg" />
          <div className="h-12 bg-subtle rounded-lg" />
        </div>
      )}
    </aside>
  );
}
