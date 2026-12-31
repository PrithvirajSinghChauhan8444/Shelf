import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  captureMorphRect,
  prefersReducedMotion,
  SPRING_SMOOTH,
  type MorphRect,
} from "../../lib/motion";
import type { ChatSession } from "../../types";
import { SessionsSubmenu } from "./SessionsSubmenu";

const PANEL_LEFT = 80;
const PANEL_TOP = 16;
const PANEL_WIDTH = 316;
const PANEL_RADIUS = 20;
const PANEL_MIN_HEIGHT = 320;
const CLOSE_TRANSITION = { duration: 0.18, ease: [0.4, 0, 1, 1] as const };

function computeTargetRect(viewportHeight: number): MorphRect {
  return {
    left: PANEL_LEFT,
    top: PANEL_TOP,
    width: PANEL_WIDTH,
    height: Math.max(PANEL_MIN_HEIGHT, viewportHeight - PANEL_TOP * 2),
    borderRadius: PANEL_RADIUS,
  };
}

function computeFallbackAnchor(viewportHeight: number): MorphRect {
  return {
    left: 24,
    top: Math.max(PANEL_TOP, viewportHeight / 2 - 18),
    width: 36,
    height: 36,
    borderRadius: 13,
  };
}

function computeScale(fromRect: MorphRect, targetRect: MorphRect) {
  return {
    scaleX: Math.max(0.1, fromRect.width / Math.max(targetRect.width, 1)),
    scaleY: Math.max(0.04, fromRect.height / Math.max(targetRect.height, 1)),
  };
}

export interface PinnedSessionsPanelProps {
  open: boolean;
  anchorRef: RefObject<HTMLButtonElement | null>;
  originOverride: MorphRect | null;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onTogglePinned: () => void;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onTogglePinSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
}

/**
 * Persistent full-height Sessions panel that emerges from the navbar Chat icon
 * (or the open hover submenu when pinned in place) and retracts back to it.
 */
export function PinnedSessionsPanel({
  open,
  anchorRef,
  originOverride,
  sessions,
  activeSessionId,
  onTogglePinned,
  onSelectSession,
  onCreateSession,
  onTogglePinSession,
  onDeleteSession,
}: PinnedSessionsPanelProps) {
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window === "undefined" ? 900 : window.innerHeight,
  );
  const lastAnchorRef = useRef<MorphRect | null>(null);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    const handleResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const liveAnchor = captureMorphRect(anchorRef.current, 13);
  if (liveAnchor) {
    lastAnchorRef.current = liveAnchor;
  }

  const targetRect = computeTargetRect(viewportHeight);
  const retractAnchor =
    liveAnchor ?? lastAnchorRef.current ?? computeFallbackAnchor(viewportHeight);
  const enterOrigin = originOverride ?? retractAnchor;
  const enterScale = computeScale(enterOrigin, targetRect);
  const exitScale = computeScale(retractAnchor, targetRect);

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="pinned-sessions-panel"
          className="sessions-pinned-panel"
          aria-label="Pinned chat sessions"
          initial={
            reduced
              ? {
                  left: targetRect.left,
                  top: targetRect.top,
                  width: targetRect.width,
                  height: targetRect.height,
                  borderRadius: targetRect.borderRadius,
                  opacity: 0,
                }
              : {
                  left: enterOrigin.left,
                  top: enterOrigin.top,
                  width: enterOrigin.width,
                  height: enterOrigin.height,
                  borderRadius: enterOrigin.borderRadius,
                  opacity: 1,
                }
          }
          animate={{
            left: targetRect.left,
            top: targetRect.top,
            width: targetRect.width,
            height: targetRect.height,
            borderRadius: targetRect.borderRadius,
            opacity: 1,
          }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0.12 } }
              : {
                  left: retractAnchor.left,
                  top: retractAnchor.top,
                  width: retractAnchor.width,
                  height: retractAnchor.height,
                  borderRadius: retractAnchor.borderRadius,
                  opacity: 0,
                  transition: CLOSE_TRANSITION,
                }
          }
          transition={reduced ? { duration: 0.12 } : SPRING_SMOOTH}
        >
          <motion.div
            className="origin-morph-scaler"
            style={{
              width: PANEL_WIDTH,
              height: targetRect.height,
              transformOrigin: "top left",
            }}
            initial={reduced ? { scaleX: 1, scaleY: 1 } : enterScale}
            animate={{ scaleX: 1, scaleY: 1 }}
            exit={
              reduced
                ? { scaleX: 1, scaleY: 1, transition: { duration: 0.12 } }
                : { ...exitScale, transition: CLOSE_TRANSITION }
            }
            transition={reduced ? { duration: 0.12 } : SPRING_SMOOTH}
          >
            <div
              style={{
                width: PANEL_WIDTH,
                height: targetRect.height,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <SessionsSubmenu
                sessions={sessions}
                activeSessionId={activeSessionId}
                pinned
                onTogglePinned={onTogglePinned}
                onSelectSession={onSelectSession}
                onCreateSession={onCreateSession}
                onTogglePinSession={onTogglePinSession}
                onDeleteSession={onDeleteSession}
              />
            </div>
          </motion.div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
