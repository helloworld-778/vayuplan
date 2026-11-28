---
version: 1
slug: "src-app-assistant-page-tsx"
primary_target: "src/app/assistant/page.tsx"
related_targets:
  - "src/components/TopBar.tsx"
  - "src/components/HouseholdProfiler.tsx"
  - "src/components/TelemetryHero.tsx"
  - "src/components/TodaysSmartBrief.tsx"
  - "src/components/WorkspaceTabs.tsx"
  - "src/components/HourlyExposureChart.tsx"
  - "src/components/CommuteOptimizer.tsx"
  - "src/components/IndoorActionLab.tsx"
  - "src/components/GroundedChat.tsx"
  - "src/components/LocationChooserModal.tsx"
---

# Surface Brief: /assistant (Operate Workspace Surface)

- **Target:** `src/app/assistant/page.tsx`
- **Mode:** Operate
- **Audience:** Indian urban residents planning daily outdoor errands, commutes, N95 filtration, and indoor air sealing, alongside Challenge 6 technical evaluators.
- **Job:** Adjust location (Pan-India search, GPS, 10 curated hubs via `LocationChooserModal`) and household exposure parameters, inspect verified CPCB 24h vs 1h live telemetry and diurnal exposure windows, simulate indoor clearance, and query the grounded AI Copilot (`Ask VayuPlan`).

## Direction contract

- **LAYOUT & CHROME:** Dynamic-offset sticky `TopBar` (`--topbar-offset` via `ResizeObserver`), top-level location `<h1>` heading before the zero-reflow `HouseholdProfiler` context bar, and a 2-column AI-First Split Cockpit on `lg+` (`minmax(0,1fr)` primary telemetry/analytical pane + sticky `Ask VayuPlan` Copilot rail on the right; accessible modal sheet drawer with `inert` background isolation `<1024px`).
- **TELEMETRY & VISUALIZATION:** Pine-obsidian `TelemetryHero` banner (`<h2>`, radial SVG arc gauge, live `<ParticulateCanvas>`, flattened 6-pollutant `gap-px` matrix), `Today's Smart Brief` (`max-w-[52ch]` / `<80`-char prose measure + 3 prioritized impact cards), `HourlyExposureChart` (monotone cubic spline, HTML-labeled axes, band callout badges, interactive tangent slope derivative & undistorted circular crosshair overlay), `CommuteOptimizer`, and `IndoorActionLab` dual-chamber simulator.
- **COPILOT & ACCESSIBILITY:** Bold-verdict + bulleted AI formatting without `dangerouslySetInnerHTML`, full combobox/listbox keyboard semantics across both inline search and `LocationChooserModal` (`inert` background + opener focus restore + `44px` controls), strict `h1 -> h2 -> h3` sequence, and `<MotionConfig reducedMotion="user">` + offscreen/background canvas throttling.
