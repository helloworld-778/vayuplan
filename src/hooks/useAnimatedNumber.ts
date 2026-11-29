"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Smoothly animates a numeric display value toward a target using cubic ease-out,
 * respecting `prefers-reduced-motion: reduce`.
 *
 * @param target - Destination integer or continuous metric to converge toward.
 * @param durationMs - Animation duration in milliseconds (defaults to 420ms).
 * @returns The currently interpolated integer display value.
 */
export function useAnimatedNumber(target: number, durationMs = 420): number {
  const [displayed, setDisplayed] = useState<number>(target);
  const displayedRef = useRef<number>(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || displayedRef.current === target) {
      displayedRef.current = target;
      setDisplayed(target);
      return;
    }

    const startVal = displayedRef.current;
    let startTime: number | null = null;
    let rafId = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(startVal + (target - startVal) * eased);
      displayedRef.current = nextVal;
      setDisplayed(nextVal);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return displayed;
}
