/**
 * Accessible Indian CPCB NAQI Theme & Visual Severity Encoding (DESIGN.md).
 *
 * All 6 categories map to WCAG AA compliant light & dark-obsidian CSS token classes
 * (contrast >= 4.5:1), distinct semantic Lucide icons, and explicit text labels.
 * Severity is never communicated via color alone.
 */

import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Flame,
  AlertOctagon,
  LucideIcon,
} from "lucide-react";
import { NaqiCategory } from "@/types/air-quality";

export interface NaqiThemeConfig {
  category: NaqiCategory;
  label: string;
  rangeLabel: string;
  icon: LucideIcon;
  // Light-surface WCAG AA badge & card tint
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  surfaceBg: string;
  surfaceBorder: string;
  accentColor: string;
  // Dark-obsidian (#0B1412 / #13201D) WCAG AA+ badge & gauge tokens
  darkBadgeBg: string;
  darkText: string;
  darkAccentColor: string;
  darkAmbientWash: string;
  // Official CPCB health posture statement
  healthPosture: string;
  shortAdvice: string;
}

export const NAQI_THEMES: Record<NaqiCategory, NaqiThemeConfig> = {
  Good: {
    category: "Good",
    label: "Good",
    rangeLabel: "0 – 50",
    icon: ShieldCheck,
    badgeBg: "bg-(--naqi-good-bg) text-(--naqi-good-text) border-(--naqi-good-border)",
    badgeText: "text-(--naqi-good-text)",
    badgeBorder: "border-(--naqi-good-border)",
    surfaceBg: "bg-(--naqi-good-bg)/60",
    surfaceBorder: "border-(--naqi-good-border)",
    accentColor: "var(--naqi-good-accent)",
    darkBadgeBg:
      "bg-(--naqi-good-dark-bg) text-(--naqi-good-dark-text) border-(--naqi-good-dark-border)",
    darkText: "text-(--naqi-good-dark-text)",
    darkAccentColor: "var(--naqi-good-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-good-dark-text) 14%, transparent), color-mix(in srgb, var(--naqi-good-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture: "Minimal health impact. Clean, restorative ambient air.",
    shortAdvice: "Ideal for outdoor activities and home ventilation.",
  },
  Satisfactory: {
    category: "Satisfactory",
    label: "Satisfactory",
    rangeLabel: "51 – 100",
    icon: CheckCircle2,
    badgeBg:
      "bg-(--naqi-satisfactory-bg) text-(--naqi-satisfactory-text) border-(--naqi-satisfactory-border)",
    badgeText: "text-(--naqi-satisfactory-text)",
    badgeBorder: "border-(--naqi-satisfactory-border)",
    surfaceBg: "bg-(--naqi-satisfactory-bg)/50",
    surfaceBorder: "border-(--naqi-satisfactory-border)",
    accentColor: "var(--naqi-satisfactory-accent)",
    darkBadgeBg:
      "bg-(--naqi-satisfactory-dark-bg) text-(--naqi-satisfactory-dark-text) border-(--naqi-satisfactory-dark-border)",
    darkText: "text-(--naqi-satisfactory-dark-text)",
    darkAccentColor: "var(--naqi-satisfactory-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-satisfactory-dark-text) 12%, transparent), color-mix(in srgb, var(--naqi-satisfactory-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture: "Minor breathing discomfort may affect sensitive individuals.",
    shortAdvice: "Safe for most; sensitive groups monitor prolonged outdoor exertion.",
  },
  Moderate: {
    category: "Moderate",
    label: "Moderate",
    rangeLabel: "101 – 200",
    icon: AlertTriangle,
    badgeBg: "bg-(--naqi-moderate-bg) text-(--naqi-moderate-text) border-(--naqi-moderate-border)",
    badgeText: "text-(--naqi-moderate-text)",
    badgeBorder: "border-(--naqi-moderate-border)",
    surfaceBg: "bg-(--naqi-moderate-bg)/60",
    surfaceBorder: "border-(--naqi-moderate-border)",
    accentColor: "var(--naqi-moderate-accent)",
    darkBadgeBg:
      "bg-(--naqi-moderate-dark-bg) text-(--naqi-moderate-dark-text) border-(--naqi-moderate-dark-border)",
    darkText: "text-(--naqi-moderate-dark-text)",
    darkAccentColor: "var(--naqi-moderate-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-moderate-dark-text) 13%, transparent), color-mix(in srgb, var(--naqi-moderate-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture:
      "Breathing discomfort to people with lung disease, asthma, and heart conditions.",
    shortAdvice: "Limit heavy outdoor cardio; keep windows mostly sealed.",
  },
  Poor: {
    category: "Poor",
    label: "Poor",
    rangeLabel: "201 – 300",
    icon: AlertCircle,
    badgeBg: "bg-(--naqi-poor-bg) text-(--naqi-poor-text) border-(--naqi-poor-border)",
    badgeText: "text-(--naqi-poor-text)",
    badgeBorder: "border-(--naqi-poor-border)",
    surfaceBg: "bg-(--naqi-poor-bg)/60",
    surfaceBorder: "border-(--naqi-poor-border)",
    accentColor: "var(--naqi-poor-accent)",
    darkBadgeBg:
      "bg-(--naqi-poor-dark-bg) text-(--naqi-poor-dark-text) border-(--naqi-poor-dark-border)",
    darkText: "text-(--naqi-poor-dark-text)",
    darkAccentColor: "var(--naqi-poor-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-poor-dark-text) 14%, transparent), color-mix(in srgb, var(--naqi-poor-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture: "Breathing discomfort to most people on prolonged exposure.",
    shortAdvice: "Avoid active outdoor transit; N95 mask required outdoors.",
  },
  "Very Poor": {
    category: "Very Poor",
    label: "Very Poor",
    rangeLabel: "301 – 400",
    icon: Flame,
    badgeBg: "bg-(--naqi-verypoor-bg) text-(--naqi-verypoor-text) border-(--naqi-verypoor-border)",
    badgeText: "text-(--naqi-verypoor-text)",
    badgeBorder: "border-(--naqi-verypoor-border)",
    surfaceBg: "bg-(--naqi-verypoor-bg)/60",
    surfaceBorder: "border-(--naqi-verypoor-border)",
    accentColor: "var(--naqi-verypoor-accent)",
    darkBadgeBg:
      "bg-(--naqi-verypoor-dark-bg) text-(--naqi-verypoor-dark-text) border-(--naqi-verypoor-dark-border)",
    darkText: "text-(--naqi-verypoor-dark-text)",
    darkAccentColor: "var(--naqi-verypoor-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-verypoor-dark-text) 14%, transparent), color-mix(in srgb, var(--naqi-verypoor-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture: "Respiratory illness on prolonged exposure; severe effect on sensitive groups.",
    shortAdvice: "Strictly minimize outdoor time; seal indoor living spaces.",
  },
  Severe: {
    category: "Severe",
    label: "Severe",
    rangeLabel: "401 – 500+",
    icon: AlertOctagon,
    badgeBg: "bg-(--naqi-severe-bg) text-(--naqi-severe-text) border-(--naqi-severe-border)",
    badgeText: "text-(--naqi-severe-text)",
    badgeBorder: "border-(--naqi-severe-border)",
    surfaceBg: "bg-(--naqi-severe-bg)/60",
    surfaceBorder: "border-(--naqi-severe-border)",
    accentColor: "var(--naqi-severe-accent)",
    darkBadgeBg:
      "bg-(--naqi-severe-dark-bg) text-(--naqi-severe-dark-text) border-(--naqi-severe-dark-border)",
    darkText: "text-(--naqi-severe-dark-text)",
    darkAccentColor: "var(--naqi-severe-dark-text)",
    darkAmbientWash:
      "radial-gradient(circle at 22% 45%, color-mix(in srgb, var(--naqi-severe-dark-text) 14%, transparent), color-mix(in srgb, var(--naqi-severe-dark-bg) 16%, transparent) 55%, transparent 78%)",
    healthPosture:
      "Severe health hazard. Affects healthy people and seriously impacts sensitive groups.",
    shortAdvice: "Public health emergency posture. Stay indoors with HEPA filtration.",
  },
};

export function getNaqiTheme(category: NaqiCategory): NaqiThemeConfig {
  return NAQI_THEMES[category] || NAQI_THEMES.Moderate;
}

/**
 * Returns surface-calibrated NAQI classes for light or dark-obsidian contexts.
 */
export function getNaqiBadgeClass(
  category: NaqiCategory,
  surface: "light" | "dark" = "light"
): string {
  const theme = getNaqiTheme(category);
  return surface === "dark" ? theme.darkBadgeBg : theme.badgeBg;
}

/**
 * Returns formatted Indian Standard Time (IST) string from ISO-8601 timestamp.
 */
export function formatIstTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return isoString;
  }
}
