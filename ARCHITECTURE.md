# VayuPlan Architecture

VayuPlan separates environmental physics calculation, API security boundaries, AI narrative synthesis, and responsive UI surfaces into cleanly typed layers so every health-risk metric shown to residents is deterministic, auditable, and strictly grounded in live Indian telemetry.

---

## 1. Dual UI Surfaces

| Route        | Component Root               | Purpose                                                                                                                    |
| :----------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `/`          | `src/app/page.tsx`           | Editorial overview, non-medical advisory framing, live pan-India telemetry sounding card, and 4 preset launchers           |
| `/assistant` | `src/app/assistant/page.tsx` | Full split-cockpit workspace: telemetry hero, household profiler, interactive exposure/commute/indoor tabs, and AI Copilot |

- Error resilience is isolated at both root (`src/app/error.tsx`) and `/assistant` (`src/app/assistant/error.tsx`), alongside `src/app/not-found.tsx`. All recovery pages expose `<main id="main-content">`, `<h1>`, `role="alert"`, and `>= 44px` action targets.

---

## 2. Server Security & Boundary Layer (`src/lib/security/` & `next.config.ts`)

Every server route (`/api/locations`, `/api/air-quality`, `/api/assistant/plan`, `/api/assistant/chat`, `/api/health`) enforces strict server-side invariants:

1. **Payload & Media Guards (`body-limit.ts`)**: POST endpoints verify `application/json` (or `+json`) before parsing (`415 UNSUPPORTED_MEDIA_TYPE`) and reject declared or actual bodies exceeding `64 KB` (`413 PAYLOAD_TOO_LARGE`).
2. **Sliding-Window Rate Limiting (`rate-limit.ts`)**: Per-IP throttling (`40/min` locations, `30/min` air-quality, `12/min` AI plan and chat) returning standard `Retry-After` headers on `429`.
3. **Secret Isolation & Redaction (`env.ts`, `logger.ts`)**: Server credentials (`GEMINI_API_KEY`, `WAQI_API_TOKEN`) are read exclusively server-side; `redactSensitiveText` and `logger` scrub API keys, query secrets, bearer headers, and nested credential fields prior to console logging.
4. **Input & Geo Constraints**: Coordinates for `/api/air-quality` are bounded to India (`6–38°N`, `68–98°E`), and user chat/search inputs pass through `sanitizeString` plus Zod schemas (`src/types/`).
5. **Security Headers (`next.config.ts`)**: Enforces CSP (`script-src 'self' 'unsafe-inline'`, `frame-ancestors 'none'`, `object-src 'none'`), `COOP: same-origin`, `CORP: same-origin`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and restrictive `Permissions-Policy`.

---

## 3. Multi-Source Telemetry Pipeline (`src/lib/aqi/`)

```text
User Coordinates (Lat 6–38°N, Lon 68–98°E)
   ├──► Open-Meteo Air Quality API (past_days=1, forecast_days=2, Asia/Kolkata)
   │       └─ Hourly PM2.5, PM10, NO2, O3, CO, SO2
   └──► WAQI Ground Station API (optional token, within distance cap)
           └─ Live CPCB / DPCC PM2.5 & PM10 sub-index conversion -> µg/m³
                │
                ▼
     Rolling CPCB NAQI Calculator (rolling-naqi.ts + naqi.ts)
     • `naqi`: 24h rolling PM2.5/PM10/NO2/SO2 & 8h CO/O3 average
     • `instantaneousNaqi`: Current 1h reading (dust spike isolation)
     • `pollutantSources`: Per-pollutant ground_station vs cams_model tags
     • `hourlyForecast`: IST-sliced future 24–36h curve
```

---

## 4. Deterministic Physics First, AI Narrative Second (`src/lib/calculators/` & `src/lib/ai/`)

Before any LLM is invoked on `/api/assistant/plan` or `/api/assistant/chat`, the server computes `ComputedAnalytics`:

- **Diurnal Window Analysis (`exposure-windows.ts`)**: Evaluates daylight (`06:00–20:00` IST) rolling 2h windows, worst smog window, ventilation timing, and four daily posture ratings.
- **Commute Dose & Carbon Engine (`commute-impact.ts`)**: Quantifies inhaled `PM2.5` (`µg`) per round-trip across Indian modes and masks, plus best cleaner mode and monthly CO2 delta.
- **Indoor Mass Balance (`indoor-air.ts`)**: Combines ambient `PM2.5`, window infiltration state (`open`, `cracked`, `sealed`), HEPA filtration efficiency, baseline indoor emissions (`+10 µg/m³`), and incense/solid-fuel load (`+45 µg/m³`).

The Gemini engine (`gemini-assistant.ts`, `gemini-cascade.ts`) receives ONLY these verified metrics alongside strict negative constraints against invented statistics or raw code enums. When live model calls hit rate limits, timeouts, missing keys, or invalid output across the 5-model cascade (`gemini-4-hydrogen` down through Flash/Flash-Lite fallbacks), deterministic builders fulfill the exact contract instantaneously.

---

## 5. Client Workspace Orchestration (`src/hooks/` & `src/components/`)

- `useAssistantWorkspace` + `useWorkspaceFetchers`: Coordinate URL preset/location hydration, `AbortController` cancellation across overlapping city switches, and tab scroll navigation.
- `diurnal-geometry.ts`, `slope-geometry.ts`, `spline-path.ts`: Pure SVG math generating smooth monotone splines, clamped window highlight bands, axis ticks, and local central-difference derivatives (`µg/m³/hr`).
- `ParticulateCanvas`: High-DPI HTML5 `<canvas>` particle field paused automatically under `prefers-reduced-motion: reduce`.
