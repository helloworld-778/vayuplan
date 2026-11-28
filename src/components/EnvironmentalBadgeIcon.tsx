"use client";

import {
  AlertTriangle,
  Bike,
  Car,
  Flame,
  Footprints,
  Home,
  Lock,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunset,
  TrainFront,
  Users,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type EnvironmentalObjectKind =
  | "petrol_car"
  | "two_wheeler"
  | "metro_transit"
  | "carpool"
  | "bicycle_walk"
  | "work_from_home"
  | "windows_open"
  | "windows_cracked"
  | "windows_sealed"
  | "purifier"
  | "mask_n95"
  | "mask_other"
  | "incense"
  | "morning"
  | "afternoon"
  | "evening"
  | "sanctuary";

export type EnvironmentalBadgeTone =
  | "default"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "dark";

export interface EnvironmentalBadgeIconProps {
  kind: EnvironmentalObjectKind;
  tone?: EnvironmentalBadgeTone;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const ICON_MAP: Record<EnvironmentalObjectKind, LucideIcon> = {
  petrol_car: Car,
  two_wheeler: Bike,
  metro_transit: TrainFront,
  carpool: Users,
  bicycle_walk: Footprints,
  work_from_home: Home,
  windows_open: Wind,
  windows_cracked: AlertTriangle,
  windows_sealed: Lock,
  purifier: ShieldCheck,
  mask_n95: ShieldCheck,
  mask_other: ShieldCheck,
  incense: Flame,
  morning: Sun,
  afternoon: Sparkles,
  evening: Sunset,
  sanctuary: Home,
};

const SIZE_CLASSES: Record<NonNullable<EnvironmentalBadgeIconProps["size"]>, string> = {
  xs: "w-6 h-6 rounded-md",
  sm: "w-8 h-8 rounded-lg",
  md: "w-9 h-9 rounded-lg",
  lg: "w-10 h-10 rounded-xl",
};

const ICON_SIZE_CLASSES: Record<
  NonNullable<EnvironmentalBadgeIconProps["size"]>,
  string
> = {
  xs: "w-3.5 h-3.5",
  sm: "w-4 h-4",
  md: "w-4 h-4",
  lg: "w-5 h-5",
};

const TONE_CLASSES: Record<EnvironmentalBadgeTone, string> = {
  default: "bg-subtle border-subtle text-ink-secondary",
  accent: "bg-accent-wash border-accent-border text-accent",
  success: "bg-success-surface border-success text-success",
  warning: "bg-warning-surface border-warning text-warning",
  danger: "bg-danger-surface border-danger text-danger",
  dark: "bg-obsidian-elevated border-dark text-accent-on-dark",
};

/**
 * Shared rounded-squircle badge rendering uniform geometric Lucide environmental icons
 * across commute modes, household barriers, indoor sensors, and diurnal windows.
 */
export function EnvironmentalBadgeIcon({
  kind,
  tone = "default",
  size = "md",
  className = "",
}: EnvironmentalBadgeIconProps) {
  const Icon = ICON_MAP[kind];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 border transition-colors ${SIZE_CLASSES[size]} ${TONE_CLASSES[tone]} ${className}`}
    >
      <Icon className={ICON_SIZE_CLASSES[size]} />
    </span>
  );
}
