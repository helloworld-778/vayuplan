"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AirQualitySnapshot, FallbackReason, HouseholdProfile } from "@/types/air-quality";
import { fetchJsonSafe } from "@/lib/http/fetch-json";
import { ChatComposer } from "@/components/chat/ChatComposer";
import {
  ChatMessage,
  ChatMessageItem,
  TypingDotsIndicator,
} from "@/components/chat/ChatMessageItem";
import { ChatStarterPrompts } from "@/components/chat/ChatStarterPrompts";
import { Sparkles, X, RotateCcw, Trash2 } from "lucide-react";
import { useReducedMotion } from "framer-motion";

export type { ChatMessage };

/** Props for the grounded Gemini AI Copilot panel and mobile drawer. */
export interface GroundedChatProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  messages?: ChatMessage[];
  onMessagesChange?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  prefillRequest?: { text: string; seq: number } | null;
  onCloseDrawer?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

const MAX_QUESTION_CHARS = 400;

/**
 * Interactive Q&A copilot anchored against live air-quality telemetry and
 * Stage 2 microenvironment calculations, with automatic deterministic fallback.
 */
export function GroundedChat({
  snapshot,
  profile,
  messages: controlledMessages,
  onMessagesChange,
  prefillRequest = null,
  onCloseDrawer,
  className = "",
  style,
}: GroundedChatProps) {
  const shouldReduceMotion = useReducedMotion();
  const [question, setQuestion] = useState("");
  const [internalMessages, setInternalMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const messages = controlledMessages ?? internalMessages;
  const updateMessages = onMessagesChange ?? setInternalMessages;
  const city = snapshot.location.name;
  const cleanPersona = profile.persona.replaceAll("_", " ");

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(120, Math.max(44, el.scrollHeight))}px`;
  }, [question]);

  useEffect(() => {
    if (prefillRequest && prefillRequest.seq > 0) {
      setQuestion(prefillRequest.text.slice(0, MAX_QUESTION_CHARS));
      const timer = setTimeout(() => textareaRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [prefillRequest]);

  useEffect(() => {
    if (messages.length > 0 && typeof threadEndRef.current?.scrollIntoView === "function") {
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      threadEndRef.current.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [messages.length]);

  const handleSubmit = async (textToSend: string, opts?: { isRetry?: boolean }) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    setLastFailedQuestion(null);

    if (!opts?.isRetry) {
      updateMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          sender: "user",
          text: trimmed,
          timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      setQuestion("");
    }

    setIsLoading(true);
    try {
      const data = await fetchJsonSafe<{
        answer: string;
        mode?: "ai" | "deterministic_fallback";
        fallbackReason?: FallbackReason;
        citedMetrics?: string[];
      }>(
        "/api/assistant/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: trimmed, snapshot, profile }),
        },
        "Failed to receive answer."
      );

      updateMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "assistant",
          text: data.answer,
          mode: data.mode,
          fallbackReason: data.fallbackReason,
          citedMetrics: data.citedMetrics,
          timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (err) {
      setError((err as Error).message || "Chat service error.");
      setLastFailedQuestion(trimmed);
      if (!opts?.isRetry && !question.trim()) {
        setQuestion(trimmed);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={style}
      className={`bg-surface border border-subtle rounded-xl elevation-2 overflow-hidden flex flex-col min-h-95 lg:min-h-0 ${className}`}
    >
      <div className="px-5 py-3.5 bg-surface border-b border-subtle flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-balance text-ink">
              Ask VayuPlan
            </h2>
            <p className="text-xs text-ink-muted truncate">Grounded AI Copilot</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 max-w-full">
          <span
            title={`${city} · NAQI ${snapshot.naqi}`}
            className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-md bg-subtle border border-subtle text-ink-secondary truncate max-w-35 sm:max-w-50"
          >
            {city} · NAQI {snapshot.naqi}
          </span>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                updateMessages([]);
                setError(null);
                setLastFailedQuestion(null);
              }}
              aria-label="Clear chat conversation"
              title="Clear chat"
              className="min-h-11 min-w-11 px-2.5 rounded-lg border border-control bg-surface hover:border-accent text-ink-secondary hover:text-ink flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close Ask VayuPlan Copilot"
              className="min-h-11 min-w-11 rounded-lg border border-control bg-surface hover:border-obsidian text-ink flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-5 space-y-5 overflow-y-auto overscroll-contain bg-surface vayu-scroll">
        {messages.length === 0 ? (
          <ChatStarterPrompts
            city={city}
            cleanPersona={cleanPersona}
            commuteDistanceKm={profile.commuteDistanceKm}
            isLoading={isLoading}
            shouldReduceMotion={shouldReduceMotion}
            onSelectPrompt={(q) => handleSubmit(q)}
          />
        ) : (
          <div role="log" aria-live="polite" aria-relevant="additions" className="space-y-5">
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <ChatMessageItem key={m.id} message={m} shouldReduceMotion={shouldReduceMotion} />
              ))}
            </AnimatePresence>
          </div>
        )}

        {isLoading && <TypingDotsIndicator shouldReduceMotion={shouldReduceMotion} />}

        {error && (
          <div
            role="alert"
            className="p-3 bg-danger-surface border border-danger text-danger text-xs rounded-lg flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            {lastFailedQuestion && (
              <button
                type="button"
                onClick={() => handleSubmit(lastFailedQuestion, { isRetry: true })}
                className="inline-flex items-center gap-1 px-3 min-h-11 rounded-lg bg-surface border border-danger font-semibold text-danger shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      <ChatComposer
        textareaRef={textareaRef}
        question={question}
        isLoading={isLoading}
        onChange={setQuestion}
        onSubmit={() => handleSubmit(question)}
      />
    </div>
  );
}
