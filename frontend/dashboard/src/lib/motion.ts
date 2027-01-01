import type { Transition } from "motion/react";

/**
 * Apple-inspired spring presets (WWDC Designing Fluid Interfaces).
 * Critically damped (`bounce: 0`) by default; slight overshoot reserved
 * strictly for physical snaps, toggles, ticks, and momentum throws.
 */
export const SPRING_SMOOTH: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.38,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.24,
};

export const SPRING_LAYOUT: Transition = {
  type: "spring",
  bounce: 0.14,
  duration: 0.32,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  bounce: 0.2,
  duration: 0.36,
};

export const SPRING_GRAPH: Transition = {
  type: "spring",
  stiffness: 560,
  damping: 30,
  mass: 0.9,
};

/** Hover-strip pop-up arising from its source icon box (calm, tactile settle). */
export const SPRING_PEEK: Transition = {
  type: "spring",
  bounce: 0.08,
  duration: 0.56,
};

/** Smooth hover-popup open (critically damped, no rubbery overshoot). */
export const SPRING_POPOVER: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.42,
};

/** Smooth hover-popup close/retract. */
export const SPRING_POPOVER_EXIT: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.32,
};

/** Critically damped surface expansion from pop-up rect to full stage bounds. */
export const SPRING_MORPH: Transition = {
  type: "spring",
  bounce: 0,
  duration: 0.68,
};

export const HOVER_INTENT_DWELL_MS = 110;
export const HOVER_INTENT_MOVE_TOLERANCE_PX = 6;
export const NAV_HOVER_CLOSE_DELAY_MS = 140;


export interface MorphRect {
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: number;
}

/** Captures the live on-screen bounds of an anchor or floating card for morph transitions. */
export function captureMorphRect(element: HTMLElement | null, borderRadius = 12): MorphRect | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    borderRadius,
  };
}

function parseNumericValue(value: number | string | undefined): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/** Computes normalized [0, 1] geometric progress between two morph rects. */
export function computeMorphProgress(
  latest: Record<string, number | string>,
  fromRect: MorphRect,
  toRect: MorphRect,
): number {
  const axes: Array<[number | undefined, number, number]> = [
    [parseNumericValue(latest.width), fromRect.width, toRect.width],
    [parseNumericValue(latest.height), fromRect.height, toRect.height],
    [parseNumericValue(latest.left), fromRect.left, toRect.left],
    [parseNumericValue(latest.top), fromRect.top, toRect.top],
  ];

  let largestDelta = 0;
  let progress = 1;
  for (const [current, from, to] of axes) {
    const delta = to - from;
    const absDelta = Math.abs(delta);
    if (current !== undefined && absDelta > largestDelta) {
      largestDelta = absDelta;
      progress = (current - from) / delta;
    }
  }
  return Math.max(0, Math.min(1, progress));
}

export const EASE_CALM = [0.4, 0, 0.6, 1] as const;

export const INSTANT_TRANSITION: Transition = {
  duration: 0.12,
  ease: "easeOut",
};

/** Apple's exponential-decay momentum projection (px/s -> px displacement). */
export function project(initialVelocity: number, decelerationRate = 0.998): number {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Progressive edge resistance so boundaries feel soft rather than frozen. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  const safeDim = Math.max(dimension, 1);
  return (overshoot * safeDim * constant) / (safeDim + constant * Math.abs(overshoot));
}

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function springOrInstant(spring: Transition): Transition {
  return prefersReducedMotion() ? INSTANT_TRANSITION : spring;
}

/** Blur + scale glass materialization variants for popovers, menus, and palettes. */
export const glassPanelVariants = {
  hidden: {
    opacity: 0,
    scale: 0.94,
    filter: "blur(20px)",
  },
  visible: {
    opacity: 1,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      type: "spring" as const,
      bounce: 0,
      duration: 0.28,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    filter: "blur(14px)",
    transition: {
      duration: 0.16,
      ease: [0.4, 0, 1, 1] as const,
    },
  },
};

export const tooltipVariants = {
  hidden: { opacity: 0, scale: 0.86, y: 3 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: "spring" as const, bounce: 0.16, duration: 0.2 },
  },
  exit: {
    opacity: 0,
    scale: 0.92,
    transition: { duration: 0.1 },
  },
};
