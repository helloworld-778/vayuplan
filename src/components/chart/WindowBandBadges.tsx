"use client";

import React from "react";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import { WindowBandSpan } from "@/lib/charts/diurnal-geometry";

/** Props for rendering Best 2h and Peak Smog window callout badges above the SVG plot. */
export interface WindowBandBadgesProps {
  bestSpan: WindowBandSpan | null;
  worstSpan: WindowBandSpan | null;
}

/**
 * Displays aligned Best 2h and Peak Smog pills above the diurnal curve on desktop
 * and cleanly wraps them into a flow row on mobile viewports.
 */
export function WindowBandBadges({ bestSpan, worstSpan }: WindowBandBadgesProps) {
  if (!bestSpan && !worstSpan) return null;

  const isBandClose =
    bestSpan !== null &&
    worstSpan !== null &&
    Math.abs(bestSpan.centerPct - worstSpan.centerPct) < 34;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 mb-2.5 pl-10 sm:pl-0 sm:ml-10 sm:block sm:relative sm:mb-2 sm:transition-all sm:duration-150 ${
        isBandClose ? "sm:h-14" : "sm:h-7"
      }`}
    >
      {bestSpan && (
        <div
          data-testid="chart-best-2h-band"
          style={
            {
              "--band-left": `clamp(14%, ${bestSpan.centerPct}%, 86%)`,
              "--band-top":
                isBandClose && worstSpan && bestSpan.centerPct > worstSpan.centerPct
                  ? "28px"
                  : "0px",
            } as React.CSSProperties
          }
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-mono font-bold tracking-wide shadow-sm whitespace-nowrap sm:absolute sm:left-(--band-left) sm:top-(--band-top) sm:-translate-x-1/2 sm:transition-all sm:duration-150 ${NAQI_THEMES.Good.badgeBg}`}
        >
          <span>BEST 2H</span>
          <span className="font-normal opacity-90">{bestSpan.labelHours}</span>
        </div>
      )}

      {worstSpan && (
        <div
          data-testid="chart-peak-smog-band"
          style={
            {
              "--band-left": `clamp(14%, ${worstSpan.centerPct}%, 86%)`,
              "--band-top":
                isBandClose && bestSpan && worstSpan.centerPct >= bestSpan.centerPct
                  ? "28px"
                  : "0px",
            } as React.CSSProperties
          }
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-mono font-bold tracking-wide shadow-sm whitespace-nowrap sm:absolute sm:left-(--band-left) sm:top-(--band-top) sm:-translate-x-1/2 sm:transition-all sm:duration-150 ${NAQI_THEMES["Very Poor"].badgeBg}`}
        >
          <span>PEAK SMOG</span>
          <span className="font-normal opacity-90">{worstSpan.labelHours}</span>
        </div>
      )}
    </div>
  );
}
