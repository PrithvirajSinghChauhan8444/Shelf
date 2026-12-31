import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import { tooltipVariants } from "../../lib/motion";

interface TooltipProps {
  content: string;
  children: ReactElement;
  delayMs?: number;
  side?: "top" | "right";
}

/**
 * Portalled hover tooltip (6px offset, flips above/below automatically or sits right of a dock,
 * spring scale 0.86 -> 1). Replaces all native browser `title` attributes.
 */
export function Tooltip({ content, children, delayMs = 260, side = "top" }: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<number | null>(null);
  const [coords, setCoords] = useState<{ x: number; y: number; placed: "top" | "bottom" | "right" } | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const show = useCallback(() => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (side === "right") {
        setCoords({
          x: Math.min(rect.right + 14, window.innerWidth - 16),
          y: Math.min(Math.max(rect.top + rect.height / 2, 18), window.innerHeight - 18),
          placed: "right",
        });
        return;
      }
      const placed = rect.top > 44 ? "top" : "bottom";
      setCoords({
        x: Math.min(Math.max(rect.left + rect.width / 2, 16), window.innerWidth - 16),
        y: placed === "top" ? rect.top - 6 : rect.bottom + 6,
        placed,
      });
    }, delayMs);
  }, [clearTimer, delayMs, side]);

  const hide = useCallback(() => {
    clearTimer();
    setCoords(null);
  }, [clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const transformFor = (placed: "top" | "bottom" | "right") => {
    if (placed === "right") return "translate(0, -50%)";
    if (placed === "top") return "translate(-50%, -100%)";
    return "translate(-50%, 0)";
  };

  return (
    <>
      <span
        ref={triggerRef}
        style={{ display: "inline-flex" }}
        onPointerEnter={show}
        onPointerLeave={hide}
        onFocus={show}
        onBlur={hide}
        onPointerDown={hide}
      >
        {children}
      </span>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {coords && content && (
              <div
                style={{
                  position: "fixed",
                  zIndex: 1200,
                  left: coords.x,
                  top: coords.y,
                  transform: transformFor(coords.placed),
                  pointerEvents: "none",
                }}
              >
                <motion.div
                  className="tooltip-portal"
                  role="tooltip"
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={tooltipVariants}
                  style={{ position: "static" }}
                >
                  {content}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
