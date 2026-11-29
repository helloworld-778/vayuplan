"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

interface AssistantErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * `/assistant` workspace error boundary providing one-click retry and fallback
 * navigation to the landing overview without exposing internal error details.
 */
export default function AssistantError({ reset }: AssistantErrorProps) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="border-b border-subtle bg-surface px-4 sm:px-6 lg:px-8 h-16 flex items-center">
        <Link
          href="/"
          aria-label="Back to VayuPlan overview"
          className="inline-flex items-center gap-2.5 min-h-[44px]"
        >
          <BrandLogo size="md" decorative />
          <span className="font-display font-bold text-lg tracking-tight text-ink">
            VayuPlan
          </span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div
          role="alert"
          className="w-full max-w-lg rounded-xl border border-subtle bg-surface p-6 sm:p-8 elevation-2 space-y-5"
        >
          <div className="w-11 h-11 rounded-lg bg-danger-surface border border-danger flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-danger-icon" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-ink">
              Air Intelligence Workspace Interrupted
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed text-pretty">
              The live air quality assistant encountered an unexpected state while updating city
              telemetry or household calculations. Reload this workspace to continue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry Workspace</span>
            </button>

            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg border border-control bg-surface hover:border-accent text-ink text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
              <span>Back to Overview</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
