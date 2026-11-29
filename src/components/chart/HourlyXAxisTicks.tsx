"use client";

import React from "react";
import type { XAxisTick } from "@/lib/charts/diurnal-geometry";

/** Props for rendering evenly sampled IST hour labels along the chart baseline. */
export interface HourlyXAxisTicksProps {
  xTicks: XAxisTick[];
}

/**
 * Renders aligned X-axis IST hour labels (`HH:00`) clamped cleanly at edges.
 */
export function HourlyXAxisTicks({ xTicks }: HourlyXAxisTicksProps) {
  return (
    <div
      aria-hidden="true"
      className="relative h-5 ml-10 mt-2 text-xs font-mono tabular-nums text-ink-muted"
    >
      {xTicks.map((tick, i) => {
        const leftStyle = tick.isFirst ? "0%" : tick.isLast ? "100%" : `${tick.pct.toFixed(2)}%`;
        const translateClass = tick.isFirst
          ? "translate-x-0 text-left"
          : tick.isLast
            ? "-translate-x-full text-right"
            : "-translate-x-1/2 text-center";

        return (
          <span
            key={`x-tick-${i}-${tick.hour}`}
            style={{ left: leftStyle }}
            className={`absolute top-0 ${translateClass} whitespace-nowrap`}
          >
            {tick.hour.toString().padStart(2, "0")}:00
          </span>
        );
      })}
    </div>
  );
}
