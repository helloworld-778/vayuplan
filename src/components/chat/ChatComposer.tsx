"use client";

import React from "react";
import { motion } from "framer-motion";
import { Send } from "lucide-react";

/** Props for the auto-expanding Ask VayuPlan copilot textarea composer. */
export interface ChatComposerProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  question: string;
  isLoading: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

/**
 * Accessible auto-expanding message composer supporting `Enter` submission,
 * `Shift+Enter` newline insertion, and live character budget indicator.
 */
export function ChatComposer({
  textareaRef,
  question,
  isLoading,
  onChange,
  onSubmit,
}: ChatComposerProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="p-3.5 border-t border-subtle bg-canvas"
    >
      <div className="flex items-end gap-2 bg-surface border border-control focus-within:border-accent rounded-xl p-1.5 transition-colors">
        <textarea
          ref={textareaRef}
          rows={1}
          value={question}
          maxLength={400}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder="Ask anything about today's air quality, masks, windows..."
          aria-label="Ask VayuPlan a question"
          disabled={isLoading}
          className="flex-1 min-w-0 resize-none text-base sm:text-sm px-2.5 py-2.5 min-h-11 max-h-30 bg-transparent text-ink placeholder:text-ink-muted focus:outline-none leading-snug"
        />
        <motion.button
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={isLoading || !question.trim()}
          aria-label="Send question"
          className="px-4 min-h-11 bg-accent hover:bg-accent-hover text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ask</span>
        </motion.button>
      </div>

      <div className="flex justify-between items-center text-xs text-ink-muted mt-1.5 px-1">
        <span>Enter to send · Shift+Enter for new line</span>
        <span className="font-mono tabular-nums">{question.length} / 400</span>
      </div>
    </form>
  );
}
