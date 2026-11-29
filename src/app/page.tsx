import { LandingNav } from "@/components/landing/LandingNav";
import { BrandLogo } from "@/components/BrandLogo";
import { HeroSection } from "@/components/landing/HeroSection";
import { ThreePillarsSection } from "@/components/landing/ThreePillarsSection";
import { ArchitecturePipeline } from "@/components/landing/ArchitecturePipeline";
import { ScenarioLaunchers } from "@/components/landing/ScenarioLaunchers";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink overflow-x-clip">
      <LandingNav />

      <main id="main-content" className="flex-1">
        <HeroSection />
        <ThreePillarsSection />
        <ArchitecturePipeline />
        <ScenarioLaunchers />
      </main>

      <footer className="border-t border-subtle bg-surface">
        <div className="max-w-360 mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-ink-secondary">
            <BrandLogo size="sm" decorative />
            <span className="font-display font-bold text-ink">VayuPlan</span>
            <span aria-hidden="true" className="text-ink-muted">
              ·
            </span>
            <span className="text-xs text-ink-muted">
              Live WAQI/CPCB &amp; Open-Meteo CAMS telemetry
            </span>
          </div>

          <p className="text-xs text-ink-muted">
            Informational environmental guidance only—not medical advice, diagnosis, or clinical
            treatment.
          </p>
        </div>
      </footer>
    </div>
  );
}
