"use client";

import React, { useEffect, useRef } from "react";

interface ParticulateCanvasProps {
  pm25: number;
  variant?: "obsidian-hero" | "chamber";
  className?: string;
  label?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hueType: "teal" | "amber" | "slate";
}

export const ParticulateCanvas: React.FC<ParticulateCanvasProps> = ({
  pm25,
  variant = "obsidian-hero",
  className = "",
  label,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let isReducedMotion = false;

    if (typeof window !== "undefined" && window.matchMedia) {
      isReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }

    // Scale particle count from 14 (at PM2.5 <= 15) to 95 (at PM2.5 >= 350)
    const normalizedPm = Math.min(Math.max(pm25, 10), 400);
    const count = Math.round(14 + ((normalizedPm - 10) / 390) * 81);

    let width = (canvas.width = canvas.parentElement?.clientWidth || 300);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 200);

    const dpr =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, 2)
        : 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const isSevere = pm25 >= 150;
    const isModerate = pm25 >= 60 && pm25 < 150;

    const particles: Particle[] = Array.from({ length: count }, () => {
      const rand = Math.random();
      let hueType: "teal" | "amber" | "slate" = "teal";
      if (isSevere) {
        hueType = rand > 0.3 ? "amber" : "slate";
      } else if (isModerate) {
        hueType = rand > 0.5 ? "slate" : "teal";
      }

      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (variant === "chamber" ? 0.4 : 0.25),
        vy: -0.15 - Math.random() * (variant === "chamber" ? 0.35 : 0.3),
        size: Math.random() * (variant === "chamber" ? 2.6 : 2.0) + 0.8,
        alpha: Math.random() * 0.4 + 0.2,
        hueType,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // In chamber variant with severe pollution, render subtle background tint
      if (variant === "chamber" && isSevere) {
        ctx.fillStyle = "rgba(49, 26, 11, 0.08)";
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!isReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          if (p.y < -5) {
            p.y = height + 5;
            p.x = Math.random() * width;
          }
          if (p.x < -5) p.x = width + 5;
          if (p.x > width + 5) p.x = -5;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);

        if (p.hueType === "amber") {
          ctx.fillStyle = `rgba(245, 158, 11, ${p.alpha * 0.75})`;
        } else if (p.hueType === "slate") {
          ctx.fillStyle = `rgba(148, 163, 184, ${p.alpha * 0.6})`;
        } else {
          // Pine-teal luminous mote
          ctx.fillStyle = `rgba(45, 212, 191, ${p.alpha * 0.7})`;
        }
        ctx.fill();
      }

      if (!isReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    const handleResize = () => {
      if (!canvas.parentElement) return;
      width = canvas.parentElement.clientWidth;
      height = canvas.parentElement.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
      if (isReducedMotion) render();
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(canvas.parentElement);
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [pm25, variant]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full block"
        style={{ width: "100%", height: "100%" }}
      />
      {label && (
        <span className="sr-only">
          {label}: {pm25} µg/m³
        </span>
      )}
    </div>
  );
};
