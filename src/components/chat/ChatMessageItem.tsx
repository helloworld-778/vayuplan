"use client";

import React from "react";
import { motion } from "framer-motion";
import { FallbackReason } from "@/types/air-quality";
import { Cpu, Sparkles, Tag } from "lucide-react";

/** Represents a single user or grounded AI message in the copilot thread. */
export interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  mode?: "ai" | "deterministic_fallback";
  fallbackReason?: FallbackReason;
  citedMetrics?: string[];
  timestamp: string;
}

function formatInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let currentList: React.ReactNode[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul
          key={`ul-${elements.length}`}
          className="space-y-1 my-1.5 pl-4 list-disc list-outside text-ink-secondary marker:text-accent"
        >
          {currentList}
        </ul>
      );
      currentList = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      currentList.push(
        <li key={`li-${idx}`} className="text-xs sm:text-sm leading-relaxed">
          {formatInlineBold(line.slice(2))}
        </li>
      );
    } else {
      flushList();
      elements.push(
        <p key={`p-${idx}`} className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
          {formatInlineBold(line)}
        </p>
      );
    }
  });

  flushList();
  return <div className="space-y-1.5">{elements}</div>;
}

/**
 * Animated particulate-clearing loading bar displayed while waiting for `/api/assistant/chat`.
 */
export function TypingDotsIndicator({
  shouldReduceMotion,
}: {
  shouldReduceMotion: boolean | null;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-subtle bg-canvas px-3.5 py-3 space-y-2 overflow-hidden"
    >
      <div className="flex items-center gap-2.5 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <motion.span
              key={idx}
              animate={
                shouldReduceMotion
                  ? undefined
                  : { y: [0, -3, 0], opacity: [0.45, 1, 0.45] }
              }
              transition={
                shouldReduceMotion
                  ? undefined
                  : {
                      duration: 0.9,
                      repeat: Infinity,
                      delay: idx * 0.16,
                      ease: "easeInOut",
                    }
              }
              className="w-1.5 h-1.5 rounded-full bg-accent"
            />
          ))}
        </span>
        <span className="font-medium text-ink">Clearing the haze...</span>
      </div>

      <div
        aria-hidden="true"
        className="relative h-1 w-full rounded-full bg-subtle overflow-hidden"
      >
        <div
          className={`absolute inset-y-0 left-0 w-1/2 rounded-full bg-accent/45 ${
            shouldReduceMotion ? "" : "vayu-shimmer-bar"
          }`}
        />
      </div>
    </motion.div>
  );
}

/** Props for rendering one message row in the grounded chat stream. */
export interface ChatMessageItemProps {
  message: ChatMessage;
  shouldReduceMotion: boolean | null;
}

/**
 * Renders a user bubble or a structured assistant response with source badge
 * (Gemini AI vs Deterministic Physics Fallback) and cited live telemetry chips.
 */
export function ChatMessageItem({
  message: m,
  shouldReduceMotion,
}: ChatMessageItemProps) {
  return (
    <motion.div
      initial={
        m.sender === "assistant" && !shouldReduceMotion
          ? { opacity: 0, y: 8, filter: "blur(8px)" }
          : { opacity: 0, y: 8 }
      }
      animate={
        m.sender === "assistant" && !shouldReduceMotion
          ? { opacity: 1, y: 0, filter: "blur(0px)" }
          : { opacity: 1, y: 0 }
      }
      transition={
        m.sender === "assistant" && !shouldReduceMotion
          ? { duration: 0.52, ease: [0.16, 1, 0.3, 1] }
          : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
      }
      className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
    >
      {m.sender === "user" ? (
        <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-obsidian text-ink-on-dark px-4 py-2.5 text-sm leading-relaxed break-words selection:bg-accent-on-dark selection:text-obsidian">
          {m.text}
        </div>
      ) : (
        <article className="w-full pb-5 border-b border-subtle last:border-b-0 space-y-2.5 text-ink">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {m.mode === "ai" ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gemini AI</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary"
                title={
                  m.fallbackReason
                    ? `Computed via Stage 2 physics (${m.fallbackReason})`
                    : "Computed via Stage 2 microenvironment physics"
                }
                data-fallback-reason={m.fallbackReason}
              >
                <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Deterministic Physics Fallback</span>
                <span className="sr-only">
                  {" "}
                  — Rule-based backup answer while live Gemini AI is unavailable.
                </span>
              </span>
            )}

            <span className="text-xs font-mono tabular-nums text-ink-muted ml-auto">
              {m.timestamp}
            </span>
          </div>

          <div className="text-sm leading-relaxed text-ink break-words">
            <FormattedMessageText text={m.text} />
          </div>

          {m.citedMetrics && m.citedMetrics.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <span className="text-xs font-semibold text-ink-muted flex items-center gap-1">
                <Tag className="w-3 h-3" aria-hidden="true" />
                <span>Cited Live Metrics</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {m.citedMetrics.map((metric, i) => (
                  <motion.span
                    key={i}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { duration: 0.25, delay: 0.1 + i * 0.05 }
                    }
                    className="text-xs font-mono tabular-nums px-2 py-0.5 rounded bg-subtle text-ink border border-subtle"
                  >
                    {metric}
                  </motion.span>
                ))}
              </div>
            </div>
          )}
        </article>
      )}
    </motion.div>
  );
}
