import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  prefersReducedMotion,
  SPRING_PEEK,
  type MorphRect,
} from "../../lib/motion";
import type { NavRoute } from "../../types";
import { NavHoverWidget } from "./NavHoverWidget";
import type { NavPreviewData } from "./navPreviewData";

export type NavMorphState =
  | { phase: "idle" }
  | {
      phase: "peek";
      route: NavRoute;
      label: string;
      anchorRect: MorphRect;
      dockRight?: number;
      data: NavPreviewData;
    }
  | {
      phase: "closing";
      route: NavRoute;
      label: string;
      anchorRect: MorphRect;
      dockRight?: number;
      data: NavPreviewData;
    };

interface NavMorphPortalProps {
  state: NavMorphState;
  shellRef: RefObject<HTMLDivElement | null>;
  onPeekEnter: () => void;
  onPeekLeave: () => void;
  onPeekClick: (route: NavRoute) => void;
  onCloseComplete: (route: NavRoute) => void;
}

const PEEK_WIDTH = 280;
const PEEK_GAP = 12;
const VIEWPORT_PAD = 12;

const ROUTE_EST_HEIGHT: Record<NavRoute, number> = {
  library: 204,
  search: 158,
  chat: 164,
  timeline: 176,
  links: 156,
  manage: 226,
  settings: 176,
  not_found: 164,
};

function computePeekRect(anchorRect: MorphRect, height: number, dockRight?: number): MorphRect {
  const maxLeft = Math.max(VIEWPORT_PAD, window.innerWidth - PEEK_WIDTH - VIEWPORT_PAD);
  const originRight = dockRight ?? anchorRect.left + anchorRect.width;
  const left = Math.min(originRight + PEEK_GAP, maxLeft);
  const centeredTop = anchorRect.top + anchorRect.height / 2 - height / 2;
  const maxTop = Math.max(VIEWPORT_PAD, window.innerHeight - height - VIEWPORT_PAD);
  const top = Math.min(Math.max(VIEWPORT_PAD, centeredTop), maxTop);
  return { left, top, width: PEEK_WIDTH, height, borderRadius: 18 };
}

/**
 * Opaque hover preview card arising directly from the hovered navbar icon rect.
 * Scales the real widget immediately from the anchor bounds to 1:1.
 * Click expansion is owned by the live destination page container itself in App.tsx.
 */
export function NavMorphPortal({
  state,
  shellRef,
  onPeekEnter,
  onPeekLeave,
  onPeekClick,
  onCloseComplete,
}: NavMorphPortalProps) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<{ route: NavRoute; height: number } | null>(null);
  const reduced = prefersReducedMotion();

  const previewTarget = state.phase === "peek" || state.phase === "closing" ? state : null;

  useLayoutEffect(() => {
    if (!previewTarget || !measureRef.current) return;
    const nextHeight = Math.ceil(measureRef.current.getBoundingClientRect().height);
    if (nextHeight > 0) {
      setMeasured((prev) =>
        prev && prev.route === previewTarget.route && prev.height === nextHeight
          ? prev
          : { route: previewTarget.route, height: nextHeight },
      );
    }
  }, [previewTarget?.route, previewTarget?.data]);

  useEffect(() => {
    if (state.phase !== "closing") return;
    const timer = window.setTimeout(() => onCloseComplete(state.route), reduced ? 120 : 210);
    return () => window.clearTimeout(timer);
  }, [state, reduced, onCloseComplete]);

  if (typeof document === "undefined" || state.phase === "idle" || !previewTarget) return null;

  const isPeek = state.phase === "peek";
  const isClosing = state.phase === "closing";

  const previewHeight =
    measured?.route === previewTarget.route
      ? measured.height
      : ROUTE_EST_HEIGHT[previewTarget.route];

  const targetPeekRect = computePeekRect(
    previewTarget.anchorRect,
    previewHeight,
    previewTarget.dockRight,
  );

  const peekScaleInit = {
    scaleX: Math.max(0.12, previewTarget.anchorRect.width / PEEK_WIDTH),
    scaleY: Math.max(0.18, previewTarget.anchorRect.height / Math.max(previewHeight, 1)),
  };

  return createPortal(
    <>
      <div
        aria-hidden="true"
        className="nav-peek-measure"
        style={{ width: PEEK_WIDTH }}
      >
        <div ref={measureRef}>
          <NavHoverWidget
            route={previewTarget.route}
            label={previewTarget.label}
            data={previewTarget.data}
          />
        </div>
      </div>

      <motion.div
        key="nav-morph-shell"
        ref={shellRef}
        role={isPeek ? "button" : undefined}
        tabIndex={isPeek ? 0 : undefined}
        aria-label={isPeek ? `Open ${state.label}` : undefined}
        aria-hidden={isClosing ? true : undefined}
        className="nav-peek-card"
        style={{
          zIndex: 860,
          pointerEvents: isPeek ? "auto" : "none",
        }}
        initial={
          reduced
            ? {
                left: targetPeekRect.left,
                top: targetPeekRect.top,
                width: targetPeekRect.width,
                height: targetPeekRect.height,
                borderRadius: targetPeekRect.borderRadius,
                opacity: 0,
              }
            : {
                left: previewTarget.anchorRect.left,
                top: previewTarget.anchorRect.top,
                width: previewTarget.anchorRect.width,
                height: previewTarget.anchorRect.height,
                borderRadius: previewTarget.anchorRect.borderRadius,
                opacity: 1,
              }
        }
        animate={
          isClosing
            ? reduced
              ? {
                  left: targetPeekRect.left,
                  top: targetPeekRect.top,
                  width: targetPeekRect.width,
                  height: targetPeekRect.height,
                  borderRadius: targetPeekRect.borderRadius,
                  opacity: 0,
                }
              : {
                  left: previewTarget.anchorRect.left,
                  top: previewTarget.anchorRect.top,
                  width: previewTarget.anchorRect.width,
                  height: previewTarget.anchorRect.height,
                  borderRadius: previewTarget.anchorRect.borderRadius,
                  opacity: 0,
                }
            : {
                left: targetPeekRect.left,
                top: targetPeekRect.top,
                width: targetPeekRect.width,
                height: targetPeekRect.height,
                borderRadius: targetPeekRect.borderRadius,
                opacity: 1,
              }
        }
        transition={
          isClosing
            ? reduced
              ? { duration: 0.1 }
              : { duration: 0.18, ease: [0.4, 0, 1, 1] as const }
            : reduced
              ? { duration: 0.12 }
              : SPRING_PEEK
        }
        onAnimationComplete={() => {
          if (state.phase === "closing") onCloseComplete(state.route);
        }}
        onPointerEnter={isPeek ? onPeekEnter : undefined}
        onPointerLeave={isPeek ? onPeekLeave : undefined}
        onClick={isPeek ? () => onPeekClick(state.route) : undefined}
        onKeyDown={
          isPeek
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPeekClick(state.route);
                }
              }
            : undefined
        }
      >
        <motion.div
          key={`scaler-${previewTarget.route}`}
          className="nav-peek-scaler"
          style={{ width: PEEK_WIDTH, height: previewHeight, transformOrigin: "top left" }}
          initial={reduced ? { scaleX: 1, scaleY: 1 } : peekScaleInit}
          animate={isClosing && !reduced ? peekScaleInit : { scaleX: 1, scaleY: 1 }}
          transition={
            isClosing
              ? { duration: 0.18, ease: [0.4, 0, 1, 1] }
              : reduced
                ? { duration: 0.1 }
                : SPRING_PEEK
          }
        >
          <NavHoverWidget
            route={previewTarget.route}
            label={previewTarget.label}
            data={previewTarget.data}
          />
        </motion.div>
      </motion.div>
    </>,
    document.body,
  );
}
