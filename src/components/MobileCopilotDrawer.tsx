"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AirQualitySnapshot, HouseholdProfile } from "@/types/air-quality";
import { ChatMessage, GroundedChat } from "@/components/GroundedChat";

/** Props for the mobile/tablet bottom-sheet Ask VayuPlan Copilot dialog. */
export interface MobileCopilotDrawerProps {
  isOpen: boolean;
  snapshot: AirQualitySnapshot | null;
  profile: HouseholdProfile;
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  prefillRequest: { text: string; seq: number } | null;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

/**
 * Responsive slide-up modal sheet mounting `GroundedChat` below the `lg` desktop breakpoint.
 */
export function MobileCopilotDrawer({
  isOpen,
  snapshot,
  profile,
  messages,
  onMessagesChange,
  prefillRequest,
  dialogRef,
  onClose,
}: MobileCopilotDrawerProps) {
  return (
    <AnimatePresence>
      {isOpen && snapshot && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
          className="lg:hidden fixed inset-0 z-50 bg-obsidian/55 flex items-end justify-center overscroll-contain"
        >
          <motion.div
            ref={dialogRef}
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
              messages={messages}
              onMessagesChange={onMessagesChange}
              prefillRequest={prefillRequest}
              onCloseDrawer={onClose}
              className="h-full rounded-none border-0 rounded-t-2xl"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
