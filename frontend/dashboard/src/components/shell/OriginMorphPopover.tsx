import { AnimatePresence, motion } from "motion/react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  prefersReducedMotion,
  SPRING_POPOVER,
  SPRING_POPOVER_EXIT,
  type MorphRect,
} from "../../lib/motion";

const VIEWPORT_PAD = 16;

export interface OriginMorphPopoverProps {
  open: boolean;
  /** Key identifying the logical surface so switching triggers re-emerges from the new anchor. */
  surfaceKey: string;
  /** Remount key used to dismiss the popover immediately on navigation (skips exit). */
  dismissKey?: number;
  anchorRect: MorphRect | null;
  targetWidth: number;
  targetRadius?: number;
  /** Horizontal gap between the anchor's container edge (`originRight`) and the resting card. */
  gap?: number;
  /** Explicit right edge of the anchor's container (e.g., floating dock or parent menu). */
  originRight?: number;
  minHeight?: number;
  maxHeight?: number;
  zIndex?: number;
  className?: string;
  role?: "dialog" | "menu";
  ariaLabel: string;
  popoverRef?: RefObject<HTMLDivElement | null>;
  onExitComplete?: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  children: ReactNode;
}

const POPOVER_EXIT_TRANSITION = {
  left: SPRING_POPOVER_EXIT,
  top: SPRING_POPOVER_EXIT,
  width: SPRING_POPOVER_EXIT,
  height: SPRING_POPOVER_EXIT,
  borderRadius: SPRING_POPOVER_EXIT,
  opacity: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
};

function computeTargetRect(
  anchorRect: MorphRect,
  width: number,
  height: number,
  borderRadius: number,
  gap: number,
  originRight?: number,
  lockedTop?: number | null,
): MorphRect {
  const maxLeft = Math.max(VIEWPORT_PAD, window.innerWidth - width - VIEWPORT_PAD);
  const rightEdge = originRight ?? anchorRect.left + anchorRect.width;
  const left = Math.min(rightEdge + gap, maxLeft);
  const anchorCenterY = anchorRect.top + anchorRect.height / 2;
  const maxTop = Math.max(VIEWPORT_PAD, window.innerHeight - height - VIEWPORT_PAD);
  const baseTop = lockedTop ?? anchorCenterY - height / 2;
  const top = Math.min(Math.max(VIEWPORT_PAD, baseTop), maxTop);
  return { left, top, width, height, borderRadius };
}

/**
 * Reusable opaque Origin-Morph popover that emerges physically out of its
 * trigger icon or row (`anchorRect`) and retracts back into it on close.
 * Uses a single live inner node measured via ResizeObserver so interactive
 * controls and Framer Motion `layoutId` pills are never duplicated.
 */
export function OriginMorphPopover({
  open,
  surfaceKey,
  dismissKey = 0,
  anchorRect,
  targetWidth,
  targetRadius = 18,
  gap = 12,
  originRight,
  minHeight,
  maxHeight = 540,
  zIndex = 845,
  className,
  role = "dialog",
  ariaLabel,
  popoverRef,
  onExitComplete,
  onPointerEnter,
  onPointerLeave,
  children,
}: OriginMorphPopoverProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const lockedTopRef = useRef<{ key: string; top: number } | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(() =>
    minHeight ? Math.min(minHeight, maxHeight) : 240,
  );
  const reduced = prefersReducedMotion();

  if (!open) {
    lockedTopRef.current = null;
  }

  useLayoutEffect(() => {
    if (!open || !innerRef.current) return;
    const node = innerRef.current;

    const update = () => {
      const floor = minHeight ? Math.min(minHeight, maxHeight) : 0;
      const next = Math.max(Math.ceil(node.scrollHeight), floor);
      if (next > 0) {
        const clamped = Math.min(next, maxHeight);
        // Pin the top edge once per open surface so later resizes expand downward only.
        if (anchorRect && lockedTopRef.current?.key !== surfaceKey) {
          const anchorCenterY = anchorRect.top + anchorRect.height / 2;
          const maxTop = Math.max(VIEWPORT_PAD, window.innerHeight - clamped - VIEWPORT_PAD);
          lockedTopRef.current = {
            key: surfaceKey,
            top: Math.min(Math.max(VIEWPORT_PAD, anchorCenterY - clamped / 2), maxTop),
          };
        }
        setMeasuredHeight((prev) => (Math.abs(prev - clamped) > 1 ? clamped : prev));
      }
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, surfaceKey, anchorRect, minHeight, maxHeight]);

  const effectiveAnchor = anchorRect;
  const activeLockedTop = lockedTopRef.current?.key === surfaceKey ? lockedTopRef.current.top : null;

  return (
    <AnimatePresence key={dismissKey} onExitComplete={onExitComplete}>
      {open && effectiveAnchor && (
        (() => {
          const targetRect = computeTargetRect(
            effectiveAnchor,
            targetWidth,
            measuredHeight,
            targetRadius,
            gap,
            originRight,
            activeLockedTop,
          );
          const scaleInit = {
            scaleX: Math.max(0.12, effectiveAnchor.width / Math.max(targetWidth, 1)),
            scaleY: Math.max(0.12, effectiveAnchor.height / Math.max(measuredHeight, 1)),
          };

          return (
            <motion.div
              key={surfaceKey}
              ref={popoverRef}
              role={role}
              aria-label={ariaLabel}
              className={`origin-morph-popover${className ? ` ${className}` : ""}`}
              style={{ zIndex }}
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
                      left: effectiveAnchor.left,
                      top: effectiveAnchor.top,
                      width: effectiveAnchor.width,
                      height: effectiveAnchor.height,
                      borderRadius: effectiveAnchor.borderRadius,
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
                  ? { opacity: 0, transition: { duration: 0.1 } }
                  : {
                      left: effectiveAnchor.left,
                      top: effectiveAnchor.top,
                      width: effectiveAnchor.width,
                      height: effectiveAnchor.height,
                      borderRadius: effectiveAnchor.borderRadius,
                      opacity: 0,
                      transition: POPOVER_EXIT_TRANSITION,
                    }
              }
              transition={reduced ? { duration: 0.12 } : SPRING_POPOVER}
              onPointerEnter={onPointerEnter}
              onPointerLeave={onPointerLeave}
            >
              <motion.div
                className="origin-morph-scaler"
                style={{
                  width: targetWidth,
                  height: measuredHeight,
                  transformOrigin: "top left",
                }}
                initial={reduced ? { scaleX: 1, scaleY: 1 } : scaleInit}
                animate={{ scaleX: 1, scaleY: 1 }}
                exit={
                  reduced
                    ? { scaleX: 1, scaleY: 1, transition: { duration: 0.1 } }
                    : { ...scaleInit, transition: SPRING_POPOVER_EXIT }
                }
                transition={reduced ? { duration: 0.12 } : SPRING_POPOVER}
              >
                <div
                  ref={innerRef}
                  className="origin-morph-inner"
                  style={{
                    width: targetWidth,
                    minHeight: minHeight ? Math.min(minHeight, maxHeight) : undefined,
                    height: minHeight ? measuredHeight : undefined,
                    maxHeight,
                  }}
                >
                  {children}
                </div>
              </motion.div>
            </motion.div>
          );
        })()
      )}
    </AnimatePresence>
  );
}
