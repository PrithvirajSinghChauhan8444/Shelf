/**
 * Small localStorage helpers for persisted UI preferences, onboarding state,
 * and dismissible callouts. All reads/writes are safe in restricted contexts.
 */
export const PREFERENCE_KEYS = {
  libraryLayout: "shelf_library_layout_v1",
  libraryDensity: "shelf_library_density_v1",
  onboardingComplete: "shelf_onboarding_complete_v1",
  onboardingChecklist: "shelf_onboarding_checklist_v1",
  whatsNewDismissed: "shelf_whats_new_dismissed_v1",
  coachMarks: "shelf_coach_marks_v1",
  lastRoute: "shelf_last_route_v1",
} as const;

export function readStorageValue(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorageValue(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

export function removeStorageValue(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}

export function readBooleanPreference(key: string, fallback = false): boolean {
  const raw = readStorageValue(key);
  if (raw === null) return fallback;
  return raw === "true";
}

export function writeBooleanPreference(key: string, value: boolean): void {
  writeStorageValue(key, String(value));
}

export function readJsonPreference<T>(key: string, fallback: T): T {
  const raw = readStorageValue(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonPreference(key: string, value: unknown): void {
  writeStorageValue(key, JSON.stringify(value));
}

export function readStringPreference<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = readStorageValue(key);
  return raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}
