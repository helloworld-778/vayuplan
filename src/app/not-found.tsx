import React from "react";
import Link from "next/link";
import { ArrowRight, Compass, Home } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

/**
 * Branded 404 Not Found page matching VayuPlan tokens and linking directly to `/` and `/assistant`.
 */
export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="border-b border-subtle bg-surface px-4 sm:px-6 lg:px-8 h-16 flex items-center">
        <Link href="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
          <BrandLogo size="sm" decorative />
          <span className="font-display font-bold text-lg tracking-tight text-ink">
            VayuPlan
          </span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-xl border border-subtle bg-surface p-6 sm:p-8 elevation-2 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-accent-wash border border-subtle flex items-center justify-center text-accent">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded bg-subtle border border-subtle text-ink-secondary">
              HTTP 404
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-ink">
              Page Not Found
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed text-pretty">
              The requested VayuPlan route could not be found. Launch the live Indian Air Quality
              Assistant or return to the city overview.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/assistant"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors"
            >
              <span>Open Air Quality Assistant</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg border border-control bg-surface hover:border-accent text-ink text-sm font-semibold transition-colors"
            >
              <Home className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
