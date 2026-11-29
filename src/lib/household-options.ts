import {
  CommuteMode,
  MaskType,
  PersonaType,
  WindowsState,
} from "@/types/air-quality";

export interface HouseholdOption<T extends string> {
  value: T;
  label: string;
}

export const HOUSEHOLD_PERSONAS: Array<HouseholdOption<PersonaType> & { desc: string }> = [
  {
    value: "commuter",
    label: "Commuter",
    desc: "Daily office or campus travel",
  },
  {
    value: "family_with_kids",
    label: "Family with Kids",
    desc: "Children & school schedules",
  },
  {
    value: "senior_citizen",
    label: "Senior Citizen",
    desc: "Cardiopulmonary protection focus",
  },
  {
    value: "student_athlete",
    label: "Student / Athlete",
    desc: "High-ventilation outdoor sessions",
  },
];

export const COMMUTE_MODE_OPTIONS: HouseholdOption<CommuteMode>[] = [
  { value: "petrol_car", label: "Solo Car" },
  { value: "two_wheeler", label: "Two-Wheeler" },
  { value: "metro_transit", label: "Metro / Train" },
  { value: "carpool", label: "Carpool / Cab" },
  { value: "bicycle_walk", label: "Bicycle / Walk" },
  { value: "work_from_home", label: "Remote / WFH" },
];

export const MASK_OPTIONS: Array<HouseholdOption<MaskType> & { filtration: string }> = [
  { value: "none", label: "None", filtration: "0%" },
  { value: "cloth", label: "Cloth", filtration: "~25%" },
  { value: "surgical", label: "Surgical", filtration: "~55%" },
  { value: "n95", label: "N95 / FFP2", filtration: "≥95%" },
];

export const WINDOW_STATE_OPTIONS: HouseholdOption<WindowsState>[] = [
  { value: "open", label: "Open (85% infiltration)" },
  { value: "cracked", label: "Cracked (60% infiltration)" },
  { value: "sealed", label: "Sealed (35% infiltration)" },
];

/** Resolves a display label for a household option value, falling back to the raw value. */
export function getHouseholdOptionLabel<T extends string>(
  items: Array<HouseholdOption<T>>,
  val: T
): string {
  return items.find((i) => i.value === val)?.label ?? val;
}
