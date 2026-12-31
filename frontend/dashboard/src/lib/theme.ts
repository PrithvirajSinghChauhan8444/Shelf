import { flushSync } from "react-dom";
import type { ResolvedTheme, ThemePreference } from "../types";
import { prefersReducedMotion } from "./motion";

export const THEME_STORAGE_KEY = "shelf_theme_preference";

export interface ThemeOrigin {
  x: number;
  y: number;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

let pendingOrigin: ThemeOrigin | null = null;
let fallbackTimer: number | null = null;

/** Capture the pointer/button center so the radial theme sweep anchors to its trigger. */
export function recordThemeOriginFromElement(el: Element | null): void {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  pendingOrigin = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

export function readThemePreference(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") {
      return raw;
    }
  } catch {
    // Storage may be unavailable in restricted browsing modes.
  }
  return "dark";
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "system") {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches) {
      return "light";
    }
    return "dark";
  }
  return preference;
}

export function applyThemePreference(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = preference;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore write failures; in-memory theme still updates.
  }
  return resolved;
}

/**
 * Animates a Light <-> Dark switch with a GPU-composited circular clip-path
 * reveal expanding from the clicked control (View Transitions API), falling
 * back cleanly to a calm color cross-fade when unsupported or under
 * `prefers-reduced-motion: reduce`.
 */
export function transitionThemePreference(
  nextPreference: ThemePreference,
  commitReactState: () => void,
  explicitOrigin?: ThemeOrigin,
): void {
  const root = document.documentElement;
  const currentResolved = root.dataset.theme === "light" ? "light" : "dark";
  const nextResolved = resolveTheme(nextPreference);
  const origin = explicitOrigin ?? pendingOrigin ?? {
    x: window.innerWidth / 2,
    y: 44,
  };
  pendingOrigin = null;

  if (currentResolved === nextResolved) {
    applyThemePreference(nextPreference);
    commitReactState();
    return;
  }

  const doc = document as ViewTransitionDocument;
  if (prefersReducedMotion() || typeof doc.startViewTransition !== "function") {
    root.dataset.themeTransition = "fade";
    applyThemePreference(nextPreference);
    commitReactState();
    if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    fallbackTimer = window.setTimeout(() => {
      delete root.dataset.themeTransition;
      fallbackTimer = null;
    }, 320);
    return;
  }

  const endRadius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );

  root.dataset.themeTransition = "reveal";
  const transition = doc.startViewTransition(() => {
    flushSync(() => {
      applyThemePreference(nextPreference);
      commitReactState();
    });
  });

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${origin.x}px ${origin.y}px)`,
            `circle(${endRadius}px at ${origin.x}px ${origin.y}px)`,
          ],
        },
        {
          duration: 540,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {
      // Transition interrupted or aborted; final theme state is already committed.
    });

  transition.finished
    .finally(() => {
      delete root.dataset.themeTransition;
    })
    .catch(() => {
      delete root.dataset.themeTransition;
    });
}
