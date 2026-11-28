import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md";
  decorative?: boolean;
  className?: string;
}

const DIMENSIONS = {
  sm: { px: 28, boxClass: "w-7 h-7" },
  md: { px: 36, boxClass: "w-9 h-9" },
} as const;

/**
 * Custom VayuPlan brand mark loaded from `/vayuplan-logo.png` with fixed intrinsic dimensions
 * to prevent CLS layout shifts. Decorative when paired directly beside visible "VayuPlan" text.
 */
export function BrandLogo({
  size = "md",
  decorative = true,
  className = "",
}: BrandLogoProps) {
  const { px, boxClass } = DIMENSIONS[size];

  return (
    <img
      src="/vayuplan-logo.png"
      width={px}
      height={px}
      alt={decorative ? "" : "VayuPlan"}
      aria-hidden={decorative ? true : undefined}
      decoding="async"
      className={`object-contain rounded-lg shrink-0 ${boxClass} ${className}`}
    />
  );
}
