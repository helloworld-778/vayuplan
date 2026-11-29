/**
 * Workspace state persistence and URL/preset/localStorage hydration helpers for `/assistant`.
 */

import { HouseholdProfile, ResolvedLocation } from "@/types/air-quality";
import { EVALUATOR_PRESETS } from "@/lib/presets";

const STORAGE_KEY_LOCATION = "vayuplan_location";
const STORAGE_KEY_PROFILE = "vayuplan_profile";
const COORDINATE_MATCH_TOLERANCE = 0.05;

/** Finds an evaluator preset ID matching a city name or nearby coordinate pair. */
export function findMatchingPresetId(loc: ResolvedLocation): string | null {
  const matched = Object.values(EVALUATOR_PRESETS).find(
    (p) =>
      p.location.name.toLowerCase() === loc.name.toLowerCase() ||
      (Math.abs(p.location.lat - loc.lat) < COORDINATE_MATCH_TOLERANCE &&
        Math.abs(p.location.lon - loc.lon) < COORDINATE_MATCH_TOLERANCE)
  );
  return matched ? matched.id : null;
}

/** Safely persists the active location into browser `localStorage`. */
export function persistLocation(loc: ResolvedLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY_LOCATION, JSON.stringify(loc));
  } catch {
    // Ignore storage quota or SSR access issues
  }
}

/** Safely persists the active household profile into browser `localStorage`. */
export function persistProfile(prof: HouseholdProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(prof));
  } catch {
    // Ignore storage quota or SSR access issues
  }
}

function readStoredProfile(): HouseholdProfile | null {
  try {
    const savedProf = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (!savedProf) return null;
    const parsed = JSON.parse(savedProf) as Partial<HouseholdProfile>;
    if (parsed.persona && parsed.currentCommuteMode) {
      return parsed as HouseholdProfile;
    }
  } catch {
    // Ignore corrupt localStorage entries
  }
  return null;
}

function readStoredLocation(): ResolvedLocation | null {
  try {
    const savedLoc = localStorage.getItem(STORAGE_KEY_LOCATION);
    if (!savedLoc) return null;
    const parsed = JSON.parse(savedLoc) as Partial<ResolvedLocation>;
    if (parsed.lat && parsed.lon && parsed.name) {
      return parsed as ResolvedLocation;
    }
  } catch {
    // Ignore corrupt localStorage entries
  }
  return null;
}

/** Resolved initial location, profile, and preset identifier for `/assistant`. */
export interface InitialWorkspaceState {
  location: ResolvedLocation;
  profile: HouseholdProfile;
  activePresetId: string | null;
}

/**
 * Resolves initial `/assistant` workspace state in strict priority order:
 * 1. Explicit `?preset=...` query param
 * 2. Explicit `?lat=&lon=&name=` URL coordinates (+ saved profile if available)
 * 3. Saved `localStorage` location & profile, falling back to `delhi-commuter`
 */
export function resolveInitialWorkspaceState(searchParamsKey: string): InitialWorkspaceState {
  const defaultPreset = EVALUATOR_PRESETS["delhi-commuter"];
  const params = new URLSearchParams(searchParamsKey);
  const presetParam = params.get("preset");
  const latParam = params.get("lat");
  const lonParam = params.get("lon");
  const nameParam = params.get("name");
  const stateParam = params.get("state");

  if (presetParam && presetParam in EVALUATOR_PRESETS) {
    const matched = EVALUATOR_PRESETS[presetParam];
    persistLocation(matched.location);
    persistProfile(matched.profile);
    return {
      location: matched.location,
      profile: matched.profile,
      activePresetId: matched.id,
    };
  }

  if (latParam && lonParam && nameParam && nameParam.trim()) {
    const parsedLat = parseFloat(latParam);
    const parsedLon = parseFloat(lonParam);
    if (isFinite(parsedLat) && isFinite(parsedLon)) {
      return {
        location: {
          name: nameParam.trim(),
          state: stateParam?.trim() || "India",
          country: "India",
          lat: parsedLat,
          lon: parsedLon,
        },
        profile: readStoredProfile() ?? defaultPreset.profile,
        activePresetId: null,
      };
    }
  }

  const storedLoc = readStoredLocation();
  const storedProf = readStoredProfile();

  return {
    location: storedLoc ?? defaultPreset.location,
    profile: storedProf ?? defaultPreset.profile,
    activePresetId: storedLoc ? findMatchingPresetId(storedLoc) : "delhi-commuter",
  };
}
