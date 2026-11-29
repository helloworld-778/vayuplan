import React from "react";

/** Technical reference and telemetry provenance footer rendered at the bottom of `/assistant`. */
export function WorkspaceFooter() {
  return (
    <footer className="border-t border-subtle bg-surface py-6 px-4 sm:px-6 lg:px-8 mt-10 text-xs text-ink-muted">
      <div className="max-w-360 mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-ink">VayuPlan</span>
          <span aria-hidden="true">·</span>
          <span>CPCB NAQI Technical Reference</span>
          <span aria-hidden="true">·</span>
          <span>Informational guidance only, not medical advice</span>
        </div>

        <div className="text-xs text-ink-muted">
          Ground Station Telemetry via WAQI &amp; Open-Meteo CAMS · Grounded AI via Gemini
        </div>
      </div>
    </footer>
  );
}
