import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  prefersReducedMotion,
  SPRING_POPOVER,
  SPRING_POPOVER_EXIT,
  SPRING_SMOOTH,
  type MorphRect,
} from "../../lib/motion";

const PANEL_LEFT = 80;
const PANEL_TOP = 32;
const PANEL_WIDTH = 316;
const PANEL_RADIUS = 20;
const PANEL_MIN_HEIGHT = 320;
const HOVER_HEIGHT = 520;
const HOVER_GAP = 16;
const VIEWPORT_PAD = 16;
const SURFACE_EXIT_TRANSITION = {
  left: SPRING_POPOVER_EXIT,
  top: SPRING_POPOVER_EXIT,
  width: SPRING_POPOVER_EXIT,
  height: SPRING_POPOVER_EXIT,
  borderRadius: SPRING_POPOVER_EXIT,
  opacity: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

function computeFallbackAnchor(viewportHeight: number): MorphRect {
  return {
    left: 24,
    top: Math.max(PANEL_TOP, viewportHeight / 2 - 18),
    width: 36,
    height: 36,
    borderRadius: 13,
  };
}

function computeHoverRect(
  anchorRect: MorphRect,
  dockRight: number | null | undefined,
  viewportWidth: number,
  viewportHeight: number,
): MorphRect {
  const maxHeight = Math.max(260, Math.min(680, viewportHeight - 32));
  const height = Math.min(HOVER_HEIGHT, maxHeight);
  const maxLeft = Math.max(VIEWPORT_PAD, viewportWidth - PANEL_WIDTH - VIEWPORT_PAD);
  const originRight = dockRight ?? anchorRect.left + anchorRect.width;
  const left = Math.min(originRight + HOVER_GAP, maxLeft);
  const anchorCenterY = anchorRect.top + anchorRect.height / 2;
  const maxTop = Math.max(VIEWPORT_PAD, viewportHeight - height - VIEWPORT_PAD);
  const top = Math.min(Math.max(VIEWPORT_PAD, anchorCenterY - height / 2), maxTop);
  return { left, top, width: PANEL_WIDTH, height, borderRadius: PANEL_RADIUS };
}

function computePinnedRect(viewportHeight: number): MorphRect {
  return {
    left: PANEL_LEFT,
    top: PANEL_TOP,
    width: PANEL_WIDTH,
    height: Math.max(PANEL_MIN_HEIGHT, viewportHeight - PANEL_TOP * 2),
    borderRadius: PANEL_RADIUS,
  };
}

function computeScale(fromRect: MorphRect, targetRect: MorphRect) {
  return {
    scaleX: Math.max(0.1, fromRect.width / Math.max(targetRect.width, 1)),
    scaleY: Math.max(0.04, fromRect.height / Math.max(targetRect.height, 1)),
  };
}

export interface SessionsSurfaceProps {
  open: boolean;
  mode: "hover" | "pinned";
  /** Remount key used to dismiss the surface immediately on navigation. */
  dismissKey?: number;
  anchorRect: MorphRect | null;
  dockRight?: number | null;
  surfaceRef?: RefObject<HTMLDivElement | null>;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  onExitComplete?: () => void;
  children: ReactNode;
}

/**
 * Single Sessions surface that owns both the hover card and the pinned panel.
 * Switching hover -> pinned retargets the same mounted element so the card
 * expands into place without an exit/re-enter gap.
 */
export function SessionsSurface({
  open,
  mode,
  dismissKey = 0,
  anchorRect,
  dockRight,
  surfaceRef,
  onPointerEnter,
  onPointerLeave,
  onExitComplete,
  children,
}: SessionsSurfaceProps) {
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window === "undefined"
      ? { width: 1440, height: 900 }
      : { width: window.innerWidth, height: window.innerHeight },
  );
  const lastAnchorRef = useRef<MorphRect | null>(null);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    const handleResize = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (anchorRect) {
    lastAnchorRef.current = anchorRect;
  }

  const retractAnchor =
    anchorRect ?? lastAnchorRef.current ?? computeFallbackAnchor(viewport.height);
  const targetRect =
    mode === "pinned"
      ? computePinnedRect(viewport.height)
      : computeHoverRect(retractAnchor, dockRight, viewport.width, viewport.height);
  const enterScale = computeScale(retractAnchor, targetRect);
  const transition = reduced ? { duration: 0.12 } : mode === "pinned" ? SPRING_SMOOTH : SPRING_POPOVER;

  return (
    <AnimatePresence key={dismissKey} onExitComplete={onExitComplete}>
      {open && (
        <motion.div
          ref={surfaceRef}
          key="sessions-surface"
          role="dialog"
          aria-label={mode === "pinned" ? "Pinned chat sessions" : "Chat sessions menu"}
          className={`origin-morph-popover sessions-surface${mode === "pinned" ? " sessions-surface--pinned" : ""}`}
          style={{ zIndex: mode === "pinned" ? 66 : 845 }}
          initial={
            reduced
              ? { ...targetRect, opacity: 0 }
              : { ...retractAnchor, opacity: 1 }
          }
          animate={{ ...targetRect, opacity: 1 }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0.1 } }
              : { ...retractAnchor, opacity: 0, transition: SURFACE_EXIT_TRANSITION }
          }
          transition={transition}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          <motion.div
            className="origin-morph-scaler"
            style={{ width: PANEL_WIDTH, transformOrigin: "top left" }}
            initial={
              reduced
                ? { height: targetRect.height, scaleX: 1, scaleY: 1 }
                : { height: targetRect.height, ...enterScale }
            }
            animate={{ height: targetRect.height, scaleX: 1, scaleY: 1 }}
            exit={
              reduced
                ? { height: targetRect.height, scaleX: 1, scaleY: 1, transition: { duration: 0.1 } }
                : { ...enterScale, height: targetRect.height, transition: SPRING_POPOVER_EXIT }
            }
            transition={transition}
          >
            <div
              className="origin-morph-inner"
              style={{ width: PANEL_WIDTH, height: "100%" }}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
