"use client";

import React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

/** Props for the non-blocking telemetry error banner in `/assistant`. */
export interface WorkspaceAlertBannerProps {
  message: string;
  onRetry: () => void;
}

/** Accessible alert strip allowing manual retry when upstream air telemetry fails. */
export function WorkspaceAlertBanner({ message, onRetry }: WorkspaceAlertBannerProps) {
  return (
    <div
      role="alert"
      className="p-4 rounded-xl bg-danger-surface border border-danger text-danger flex flex-wrap items-start justify-between gap-3 text-xs elevation-1"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-danger-icon shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <span className="font-semibold block text-sm">Telemetry Service Alert</span>
          <p className="mt-0.5">{message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3.5 min-h-11 bg-surface border border-danger hover:border-obsidian rounded-lg text-danger font-semibold shrink-0 transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Retry</span>
      </button>
    </div>
  );
}
