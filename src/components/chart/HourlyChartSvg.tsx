"use client";

import React from "react";
import { motion, MotionValue } from "framer-motion";
import { NAQI_THEMES } from "@/lib/aqi/theme";
import {
  DIURNAL_CHART_VIEWBOX,
  PlotPoint,
  TangentSegmentData,
  WindowBandSpan,
} from "@/lib/charts/diurnal-geometry";

/** Props for the interactive diurnal PM2.5 SVG curve canvas and pointer layer. */
export interface HourlyChartSvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  coords: PlotPoint[];
  columns: Array<{ x: number; w: number }>;
  linePath: string;
  areaPath: string;
  animationKey: string;
  shouldReduceMotion: boolean | null;
  bestSpan: WindowBandSpan | null;
  worstSpan: WindowBandSpan | null;
  tangentData: TangentSegmentData | null;
  activeCoord: PlotPoint | null;
  springX: MotionValue<number>;
  springY: MotionValue<number>;
  dotLeftPct: MotionValue<string>;
  dotTopPct: MotionValue<string>;
  onScrubClientX: (clientX: number) => void;
  onActivateIndex: (idx: number) => void;
}

const { width, height, paddingX, paddingY, chartHeight } = DIURNAL_CHART_VIEWBOX;

/**
 * Renders the monotone cubic spline SVG curve, gridlines, Best 2h / Peak Smog shading,
 * tangent slope indicator, spring crosshair guide lines, and pointer hit columns.
 */
export function HourlyChartSvg({
  svgRef,
  coords,
  columns,
  linePath,
  areaPath,
  animationKey,
  shouldReduceMotion,
  bestSpan,
  worstSpan,
  tangentData,
  activeCoord,
  springX,
  springY,
  dotLeftPct,
  dotTopPct,
  onScrubClientX,
  onActivateIndex,
}: HourlyChartSvgProps) {
  return (
    <div className="relative w-full h-44 sm:h-52">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-full block overflow-visible touch-pan-y"
        preserveAspectRatio="none"
        role="img"
        aria-label="Diurnal hourly air quality curve"
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // Ignore synthetic test events without active pointerId
          }
          onScrubClientX(e.clientX);
        }}
        onPointerMove={(e) => onScrubClientX(e.clientX)}
        onPointerUp={(e) => {
          try {
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture?.(e.pointerId);
            }
          } catch {
            // Ignore pointer release edge cases
          }
        }}
      >
        <defs>
          <linearGradient id="diurnalTealFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = paddingY + chartHeight * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={paddingX}
              y1={y}
              x2={width - paddingX}
              y2={y}
              stroke={ratio === 0 ? "var(--border-control)" : "var(--border-subtle)"}
              strokeDasharray={ratio === 0 ? undefined : "3 3"}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        {worstSpan && (
          <g>
            <rect
              x={worstSpan.x}
              y={paddingY}
              width={worstSpan.width}
              height={chartHeight}
              fill="var(--chart-peak-fill)"
            />
            <line
              x1={worstSpan.x}
              y1={paddingY}
              x2={worstSpan.x + worstSpan.width}
              y2={paddingY}
              stroke={NAQI_THEMES["Very Poor"].accentColor}
              strokeWidth="2"
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}

        {bestSpan && (
          <g>
            <rect
              x={bestSpan.x}
              y={paddingY}
              width={bestSpan.width}
              height={chartHeight}
              fill="var(--chart-best-fill)"
            />
            <line
              x1={bestSpan.x}
              y1={paddingY}
              x2={bestSpan.x + bestSpan.width}
              y2={paddingY}
              stroke={NAQI_THEMES.Good.accentColor}
              strokeWidth="2"
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}

        {areaPath && <path d={areaPath} fill="url(#diurnalTealFill)" />}
        <motion.path
          key={animationKey}
          d={linePath}
          fill="none"
          stroke="var(--ink-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={shouldReduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={
            shouldReduceMotion ? { duration: 0 } : { duration: 0.75, ease: [0.16, 1, 0.3, 1] }
          }
        />

        {tangentData && (
          <line
            data-testid="chart-tangent-slope-segment"
            x1={tangentData.x1}
            y1={tangentData.y1}
            x2={tangentData.x2}
            y2={tangentData.y2}
            stroke={tangentData.strokeColor}
            strokeWidth="2.5"
            strokeDasharray="4 2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="pointer-events-none"
          />
        )}

        {activeCoord && (
          <g className="pointer-events-none">
            <motion.line
              x1={springX}
              y1={paddingY}
              x2={springX}
              y2={paddingY + chartHeight}
              stroke="var(--accent-primary)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
            <motion.line
              x1={paddingX}
              y1={springY}
              x2={springX}
              y2={springY}
              stroke="var(--border-control)"
              strokeWidth="1"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}

        {coords.map((_, idx) => {
          const col = columns[idx];
          if (!col) return null;
          return (
            <rect
              key={`hit-${idx}`}
              data-testid={`hour-hit-${idx}`}
              x={col.x}
              y={paddingY}
              width={col.w}
              height={chartHeight}
              fill="transparent"
              className="cursor-crosshair"
              onPointerEnter={() => onActivateIndex(idx)}
              onPointerMove={() => onActivateIndex(idx)}
              onPointerDown={() => onActivateIndex(idx)}
            />
          );
        })}
      </svg>

      {coords.length === 1 && !activeCoord && (
        <span
          aria-hidden="true"
          style={{
            left: `${(coords[0].x / width) * 100}%`,
            top: `${(coords[0].y / height) * 100}%`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-surface border-2 border-accent"
        />
      )}

      {activeCoord && (
        <motion.span
          aria-hidden="true"
          style={{ left: dotLeftPct, top: dotTopPct }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-surface border-2 border-accent flex items-center justify-center shadow-sm"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-accent" />
        </motion.span>
      )}
    </div>
  );
}
