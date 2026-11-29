"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

/** Props for suggested starter questions shown when the copilot chat thread is empty. */
export interface ChatStarterPromptsProps {
  city: string;
  cleanPersona: string;
  commuteDistanceKm: number;
  isLoading: boolean;
  shouldReduceMotion: boolean | null;
  onSelectPrompt: (question: string) => void;
}

/**
 * Displays contextual persona-aware starter questions inside an empty `GroundedChat` thread.
 */
export function ChatStarterPrompts({
  city,
  cleanPersona,
  commuteDistanceKm,
  isLoading,
  shouldReduceMotion,
  onSelectPrompt,
}: ChatStarterPromptsProps) {
  const starterQuestions = [
    `Is it safe for a ${cleanPersona} to go outside at 6 PM in ${city}?`,
    `How much PM2.5 does an N95 mask save on my ${commuteDistanceKm} km commute?`,
    `Should I open windows or keep them sealed today in ${city}?`,
    "What common indoor air pollution myth should I avoid?",
  ];

  return (
    <div className="space-y-4 py-1">
      <div>
        <p className="text-sm font-semibold text-ink">Live Telemetry Advisor Ready</p>
        <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
          Ask about your schedule, transit exposure, masks, or home ventilation in {city}. Answers
          cite live CPCB telemetry and microenvironment math directly.
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-ink-muted">Suggested prompts for your context</p>
        <div className="grid grid-cols-1 gap-1.5">
          {starterQuestions.map((q, idx) => (
            <motion.button
              whileHover={shouldReduceMotion ? undefined : { y: -1 }}
              whileTap={{ scale: 0.985 }}
              key={idx}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectPrompt(q)}
              className="py-2 px-3 min-h-11 text-xs text-ink bg-canvas border border-control hover:border-accent hover:bg-accent-wash rounded-lg transition-all duration-150 text-left leading-snug flex items-center justify-between gap-2"
            >
              <span className="line-clamp-2">&ldquo;{q}&rdquo;</span>
              <Sparkles className="w-3 h-3 text-accent shrink-0 opacity-70" aria-hidden="true" />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
