# VayuPlan — Urban Air Quality & Daily Routine Assistant for India

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black)](package.json)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-blue)](tsconfig.json)
[![Vitest Coverage](https://img.shields.io/badge/Tested-Vitest%20%2B%20axe--core-green)](vitest.config.mts)

**Live App:** [https://vayuplan.vercel.app](https://vayuplan.vercel.app)

VayuPlan translates live Indian air quality telemetry into clear, quantitative daily decisions for residents across India — **when to step outside**, **how to commute safely**, and **how to cut indoor PM2.5**. Rather than reporting abstract index numbers alone, every plan is computed first through deterministic exposure physics and grounded against CPCB NAQI methodology before optional AI narrative synthesis.

---

## Core Surfaces & User Flow

1. **Editorial Landing Page (`/`)**:
   - Presents the core thesis, non-medical environmental risk disclaimer, 1-click live sounding switcher across major Indian cities (`New Delhi`, `Mumbai`, `Kolkata`, `Bengaluru`), architecture pipeline breakdown, and 4 scenario launchers into `/assistant`.
2. **AI-First Split Cockpit Workspace (`/assistant`)**:
   - **Telemetry Hero**: Official **24-hour rolling CPCB NAQI** (with radial gauge and CPCB category semantics), clearly separated **1-hour instantaneous spike NAQI**, dominant pollutant, station distance (Haversine km), data-delay detection, and per-pollutant provenance (`Ground Station` vs `CAMS Model`).
   - **Household Context Bar (`HouseholdProfiler`)**: Configure persona (`Commuter`, `Family with kids`, `Senior citizen`, `Student athlete`), respiratory sensitivity, daily one-way distance, commute mode, mask type, window sealing state, purifier status, and indoor incense/solid-fuel combustion.
   - **Analytical Tabs (`WorkspaceTabs`)**:
     - **Daily Routine (`RoutinePlanner`)**: Interactive 24–36h IST diurnal PM2.5 curve with Best 2h Outdoor Window, Peak Smog Window, keyboard scrubber, and central-difference tangent slope (`HourlyExposureChart`), paired with daypart risk posture cards.
     - **Commute Optimizer (`CommuteOptimizer`)**: Compares round-trip inhaled PM2.5 (`µg`), N95 upgrade savings, and monthly CO2 reductions across Indian transit modes.
     - **Indoor Shield (`IndoorActionLab`)**: Interactive what-if envelope simulator paired with dual HTML5 `<canvas>` particulate fields (`ParticulateCanvas`) scaled to live outdoor and simulated indoor `µg/m³`.
   - **Persistent Ask VayuPlan Copilot (`GroundedChat`)**: Right-hand sticky copilot (and accessible mobile drawer) answering household-specific follow-ups grounded strictly in verified telemetry metrics.

---

## Evaluator Scenario Presets

Launch any preset directly from `/` or `/assistant?preset=<id>` (defined cleanly in `src/lib/presets.ts` with coordinates and household settings only — never hardcoded AQI numbers):

| Preset ID           | Location             | Persona            | Household Configuration                                                      |
| :------------------ | :------------------- | :----------------- | :--------------------------------------------------------------------------- |
| `delhi-commuter`    | New Delhi, Delhi     | `commuter`         | 14 km `petrol_car`, `surgical` mask, cracked windows                         |
| `mumbai-family`     | Mumbai, Maharashtra  | `family_with_kids` | 8 km `carpool`, respiratory sensitivity, HEPA purifier, daily incense        |
| `kolkata-senior`    | Kolkata, West Bengal | `senior_citizen`   | `work_from_home` (`0 km`), asthma/sensitivity, open windows, evening incense |
| `bengaluru-student` | Bengaluru, Karnataka | `student_athlete`  | 6 km `two_wheeler`, no mask, cracked windows                                 |

---

## Scientific Accuracy & Environmental Physics

### 1. Official 24-Hour Rolling CPCB NAQI vs. 1-Hour Spike (`src/lib/aqi/`)

- **Rolling CPCB Index (`naqi`)**: Computed across the trailing 24 hours for `PM2.5`, `PM10`, `NO2`, and `SO2`, plus trailing 8 hours for `CO` and `O3`, using CPCB linear interpolation breakpoints `[0, 500]`.
- **1-Hour Spike Index (`instantaneousNaqi`)**: Computed separately from the current station/hourly concentration so short dust plumes are visible without misrepresenting a 1-hour reading as a 24-hour official CPCB average (`averagingBasis`).
- **Fusion & Provenance**: Blends live WAQI CPCB/DPCC station measurements (`PM2.5` / `PM10`) with Open-Meteo `past_days=1&forecast_days=2` hourly history and CAMS regional gases, tagging each pollutant as `ground_station` or `cams_model`.

### 2. Deterministic Calculators (`src/lib/calculators/`)

- **Exposure Windows (`exposure-windows.ts`)**: Anchored to `Asia/Kolkata` (IST); identifies the cleanest continuous 2-hour daytime outdoor window (`06:00–20:00`), worst smog peak, and optimal cross-ventilation window.
- **Commute Impact (`commute-impact.ts`, `commute-constants.ts`)**: Models cabin/road exposure factors (`petrol_car: 0.65x`, `carpool: 0.65x`, `two_wheeler: 1.35x`, `metro_transit: 0.50x`, `bicycle_walk: 1.15x`, `work_from_home: 0`), transit speed & station overhead (`metro_transit: 32 km/h + 0.25 hr` transfer), mask penetration (`none: 1.0`, `cloth: 0.75`, `surgical: 0.45`, `n95: 0.10`), and per-km CO2 savings.
- **Indoor Filtration (`indoor-air.ts`, `indoor-constants.ts`)**: Models window infiltration (`open: 0.85`, `cracked: 0.60`, `sealed: 0.35`), HEPA capture reduction (`sealed: 0.65`, `cracked: 0.35`, `open: 0.10`), baseline household PM2.5 (`+10 µg/m³`), and indoor incense/solid-fuel emissions (`+45 µg/m³`).

### 3. AI Model Cascade & Deterministic Fallback (`src/lib/ai/`)

- Uses `@google/genai` with structured JSON schemas and system prompts grounded exclusively in verified telemetry and deterministic calculator outputs.
- Cascades across `GEMINI_MODEL` (default `gemini-4-hydrogen`) followed by `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.6-flash`, and `gemini-3.1-flash-lite`.
- On missing API keys, quota limits, timeouts, or schema errors, VayuPlan immediately serves `buildDeterministicPlan()` / deterministic Q&A without crashing or returning empty recommendations.

---

## API Endpoints

| Route                 | Method | Rate Limit / Guardrails                                     | Responsibility                                                        |
| :-------------------- | :----- | :---------------------------------------------------------- | :-------------------------------------------------------------------- |
| `/api/locations`      | `GET`  | `40 req/min` per IP                                         | Forward city search (`?q=`) & India reverse geocode (`?lat=&lon=`)    |
| `/api/air-quality`    | `GET`  | `30 req/min` per IP, `Lat 6–38°N / Lon 68–98°E`             | Fuses WAQI ground stations & Open-Meteo hourly history/forecast       |
| `/api/assistant/plan` | `POST` | `12 req/min` per IP, `64 KB` JSON limit, `415`/`413` checks | Computes physics analytics & synthesizes structured daily action plan |
| `/api/assistant/chat` | `POST` | `12 req/min` per IP, `64 KB` JSON limit, `415`/`413` checks | Answers user follow-ups grounded in live snapshot & physics metrics   |
| `/api/health`         | `GET`  | Read-only status probe                                      | Reports runtime health and key configuration presence safely          |

---

## Project Structure

```text
src/
├── app/
│   ├── api/                 # 5 Route Handlers (air-quality, locations, assistant/plan, assistant/chat, health)
│   ├── assistant/           # /assistant workspace page + segment error boundary
│   ├── error.tsx            # App-wide accessible error boundary
│   ├── not-found.tsx        # Accessible 404 recovery page
│   ├── layout.tsx           # Fonts, MotionProvider, root metadata
│   └── page.tsx             # Editorial landing page (/)
├── components/
│   ├── brief/               # BriefImpactCards
│   ├── chart/               # HourlyChartSvg, HourlyTooltipCard, HourlyXAxisTicks, WindowBandBadges
│   ├── chat/                # ChatComposer, ChatMessageItem, ChatStarterPrompts
│   ├── commute/             # CommuteComparisonTable
│   ├── household/           # HouseholdDrawerFields, IndoorEnvelopeSection
│   ├── indoor/              # InterventionCardGrid, OutdoorIndoorLedger, ParticulateChamberPanel, ProjectedIndoorBar
│   ├── landing/             # ArchitecturePipeline, HeroSection, LandingNav, LiveCitySoundingCard, ...
│   ├── location/            # LocationResultList
│   ├── routine/             # DaypartPostureGrid
│   ├── telemetry/           # PollutantMatrix
│   └── topbar/              # PresetQuickSwitcher, TopBarSearchBox
├── hooks/                   # useAssistantWorkspace, useWorkspaceFetchers, useLocationSearch, ...
├── lib/
│   ├── ai/                  # gemini-assistant, gemini-cascade, gemini-prompts, fallback-plan
│   ├── aqi/                 # fetch-air-quality, rolling-naqi, naqi, geocode, waqi-convert, theme
│   ├── calculators/         # exposure-windows, commute-impact, indoor-air (+ constants & daypart helpers)
│   ├── charts/              # diurnal-geometry, slope-geometry, spline-path
│   ├── http/                # fetch-json
│   ├── security/            # body-limit, cache, env, logger, rate-limit, sanitize
│   └── workspace/           # hydration helpers
└── types/                   # air-quality.ts & assistant.ts Zod schemas + interfaces
tests/
├── api/                     # Route handler integration & error/rate-limit tests
├── hooks/                   # Custom React hooks, AbortController & focus-trap tests
└── ui/                      # Component rendering, workspace interactions, and axe-core WCAG AA audits
```

---

## Setup & Commands

### Prerequisites

- Node.js `>= 20` and npm

### Environment Variables

Copy `.env.example` to `.env.local` for local development (never prefix server secrets with `NEXT_PUBLIC_`):

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-4-hydrogen
WAQI_API_TOKEN=optional_waqi_station_token
```

Without API keys, live Open-Meteo Indian telemetry still loads automatically and the deterministic physics engine powers recommendations seamlessly.

### Development & Verification

```bash
npm install
npm run dev           # Start Next.js dev server on http://localhost:3000
npm run format:check  # Check formatting with Prettier
npm run typecheck     # Strict TypeScript verification
npm run lint          # ESLint check across src/ and tests/
npm run test:coverage # Vitest test suite with V8 coverage report
npm run build         # Production Next.js build verification
```

---

## Engineering & Security Guarantees

- **HTTP Hardening (`next.config.ts`)**: Content-Security-Policy, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **Request Guards (`src/lib/security/`)**: Strict `64 KB` payload caps (`413`) and `application/json` validation (`415`) on all POST handlers, per-IP sliding-window rate limits, control-character sanitization, and automated API key/token log redaction.
- **Accessibility**: Verified keyboard scrubbing, WAI-ARIA `tablist`/`dialog`/`combobox` semantics, inert background isolation on drawers/modals, `prefers-reduced-motion` compliance, `44px` minimum touch targets, and automated `axe-core` WCAG 2.1 AA testing.

---

## License

Licensed under the [MIT License](LICENSE).
