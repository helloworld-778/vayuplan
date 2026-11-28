"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { NaqiCategory } from "@/types/air-quality";

export interface AtmosphericLayerProps {
  category: NaqiCategory | null;
  variant: "hero" | "obsidian" | "canvas";
  className?: string;
}

type SeverityTier = "clean" | "moderate" | "haze" | "neutral";

function resolveSeverityTier(category: NaqiCategory | null): SeverityTier {
  if (!category) return "neutral";
  if (category === "Good" || category === "Satisfactory") return "clean";
  if (category === "Moderate") return "moderate";
  return "haze";
}

/**
 * Lightweight, GPU-composited (`translate3d` + `opacity`) atmospheric air & mist layer.
 * Reacts strictly to live NAQI category without dropping surface text contrast below WCAG AA.
 * Respects `prefers-reduced-motion: reduce` and `<MotionConfig reducedMotion="user">`.
 */
export function AtmosphericLayer({
  category,
  variant,
  className = "",
}: AtmosphericLayerProps) {
  const shouldReduceMotion = useReducedMotion();
  const tier = resolveSeverityTier(category);

  // Calibrated atmospheric palettes strictly derived from DESIGN.md CSS tokens
  const wispPrimaryGradient =
    tier === "haze"
      ? variant === "obsidian"
        ? "radial-gradient(65% 60% at 25% 35%, color-mix(in srgb, var(--naqi-verypoor-dark-text) 16%, transparent) 0%, color-mix(in srgb, var(--naqi-poor-dark-text) 8%, transparent) 45%, transparent 75%)"
        : "radial-gradient(65% 60% at 25% 35%, color-mix(in srgb, var(--naqi-verypoor-text) 9%, transparent) 0%, color-mix(in srgb, var(--ink-muted) 8%, transparent) 50%, transparent 78%)"
      : tier === "moderate"
      ? variant === "obsidian"
        ? "radial-gradient(65% 60% at 28% 35%, color-mix(in srgb, var(--naqi-moderate-dark-text) 14%, transparent) 0%, color-mix(in srgb, var(--led-moderate) 6%, transparent) 48%, transparent 76%)"
        : "radial-gradient(65% 60% at 28% 35%, color-mix(in srgb, var(--led-moderate) 10%, transparent) 0%, color-mix(in srgb, var(--naqi-moderate-text) 5%, transparent) 48%, transparent 78%)"
      : tier === "clean"
      ? variant === "obsidian"
        ? "radial-gradient(65% 65% at 75% 20%, color-mix(in srgb, var(--accent-on-dark) 15%, transparent) 0%, color-mix(in srgb, var(--led-good) 6%, transparent) 45%, transparent 76%)"
        : "radial-gradient(65% 65% at 75% 20%, color-mix(in srgb, var(--accent-primary) 10%, transparent) 0%, color-mix(in srgb, var(--led-good) 5%, transparent) 48%, transparent 78%)"
      : variant === "obsidian"
      ? "radial-gradient(65% 60% at 50% 30%, color-mix(in srgb, var(--accent-on-dark) 8%, transparent) 0%, transparent 74%)"
      : "radial-gradient(65% 60% at 50% 30%, color-mix(in srgb, var(--ink-muted) 5%, transparent) 0%, transparent 74%)";

  const wispSecondaryGradient =
    tier === "haze"
      ? variant === "obsidian"
        ? "radial-gradient(60% 55% at 78% 70%, color-mix(in srgb, var(--ink-on-dark-muted) 13%, transparent) 0%, color-mix(in srgb, var(--naqi-verypoor-dark-text) 8%, transparent) 45%, transparent 76%)"
        : "radial-gradient(60% 55% at 78% 70%, color-mix(in srgb, var(--ink-secondary) 9%, transparent) 0%, color-mix(in srgb, var(--naqi-poor-text) 5%, transparent) 48%, transparent 78%)"
      : tier === "moderate"
      ? variant === "obsidian"
        ? "radial-gradient(60% 55% at 78% 68%, color-mix(in srgb, var(--led-moderate) 11%, transparent) 0%, transparent 75%)"
        : "radial-gradient(60% 55% at 78% 68%, color-mix(in srgb, var(--naqi-moderate-text) 7%, transparent) 0%, transparent 75%)"
      : tier === "clean"
      ? variant === "obsidian"
        ? "radial-gradient(55% 60% at 22% 78%, color-mix(in srgb, var(--naqi-good-dark-text) 12%, transparent) 0%, transparent 74%)"
        : "radial-gradient(55% 60% at 22% 78%, color-mix(in srgb, var(--led-good) 7%, transparent) 0%, transparent 74%)"
      : "radial-gradient(55% 55% at 75% 70%, color-mix(in srgb, var(--ink-muted) 4%, transparent) 0%, transparent 72%)";

  const opacityClass =
    variant === "canvas"
      ? "opacity-45"
      : variant === "hero"
      ? "opacity-85"
      : "opacity-95";

  return (
    <div
      aria-hidden="true"
      data-atmosphere-tier={tier}
      data-atmosphere-variant={variant}
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none transition-opacity duration-700 ${opacityClass} ${className}`}
    >
      {/* Primary drifting atmospheric plume */}
      <div
        className={`absolute -inset-12 transition-opacity duration-700 ${
          shouldReduceMotion
            ? ""
            : tier === "clean"
            ? "vayu-mist-rays"
            : "vayu-mist-wisp-a"
        }`}
        style={{ backgroundImage: wispPrimaryGradient }}
      />

      {/* Counter-drifting atmospheric depth layer */}
      <div
        className={`absolute -inset-10 transition-opacity duration-700 ${
          shouldReduceMotion ? "" : "vayu-mist-wisp-b"
        }`}
        style={{ backgroundImage: wispSecondaryGradient }}
      />

      {/* Crisp air luminous micro-motes shown only when NAQI <= 100 */}
      {tier === "clean" && variant !== "canvas" && (
        <div className="absolute inset-0">
          {[
            { top: "24%", left: "18%", duration: 9.5, delay: 0 },
            { top: "58%", left: "72%", duration: 11.5, delay: 1.4 },
            { top: "36%", left: "84%", duration: 10.5, delay: 2.2 },
          ].map((mote, i) => (
            <motion.span
              key={i}
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      y: [0, -10, 0],
                      opacity: [0.18, 0.55, 0.18],
                    }
              }
              transition={
                shouldReduceMotion
                  ? undefined
                  : {
                      duration: mote.duration,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: mote.delay,
                    }
              }
              className={`absolute w-1.5 h-1.5 rounded-full ${
                variant === "obsidian" ? "bg-accent-on-dark/45" : "bg-accent/35"
              }`}
              style={{ top: mote.top, left: mote.left }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
