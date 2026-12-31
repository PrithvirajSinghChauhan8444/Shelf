import { Check, ChevronUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  captureMorphRect,
  prefersReducedMotion,
  SPRING_PEEK,
  type MorphRect,
} from "../../lib/motion";

const VIEWPORT_PAD = 12;
const WHEEL_STEP_THRESHOLD = 36;
const WHEEL_COOLDOWN_MS = 120;
const WHEEL_RESET_MS = 180;
const CLOSE_TRANSITION = { duration: 0.18, ease: [0.4, 0, 1, 1] as const };
const ROLL_TRANSITION = { type: "spring" as const, bounce: 0, duration: 0.16 };

export interface OriginMorphDropUpOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

interface OriginMorphDropUpProps<T extends string> {
  value: T;
  options: OriginMorphDropUpOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Optional container whose top edge the resting menu clears (keeps composer text unobstructed). */
  clearAboveRef?: RefObject<HTMLElement | null>;
  menuWidth?: number;
  menuRadius?: number;
  gap?: number;
}

function measureTriggerMorphRect(element: HTMLElement | null): MorphRect | null {
  if (!element) return null;
  const computed = window.getComputedStyle(element);
  const rawRadius = Number.parseFloat(computed.borderTopLeftRadius) || 10;
  const rect = captureMorphRect(element, rawRadius);
  if (!rect) return null;
  // Cap pill radii (e.g. 9999px) to the visual half-height so interpolation stays smooth.
  return {
    ...rect,
    borderRadius: Math.min(rawRadius, rect.height / 2),
  };
}

function computeDropUpRect(
  anchorRect: MorphRect,
  width: number,
  height: number,
  borderRadius: number,
  gap: number,
  clearAboveTop?: number | null,
): { target: MorphRect; opensUp: boolean } {
  const maxLeft = Math.max(VIEWPORT_PAD, window.innerWidth - width - VIEWPORT_PAD);
  const left = Math.min(Math.max(VIEWPORT_PAD, anchorRect.left), maxLeft);
  const upBase =
    typeof clearAboveTop === "number" ? Math.min(anchorRect.top, clearAboveTop) : anchorRect.top;
  const spaceAbove = upBase - gap - VIEWPORT_PAD;
  const spaceBelow = window.innerHeight - (anchorRect.top + anchorRect.height) - gap - VIEWPORT_PAD;
  const opensUp = spaceAbove >= height || spaceAbove >= spaceBelow;

  const top = opensUp
    ? Math.max(VIEWPORT_PAD, upBase - gap - height)
    : Math.min(
        Math.max(VIEWPORT_PAD, window.innerHeight - height - VIEWPORT_PAD),
        anchorRect.top + anchorRect.height + gap,
      );

  return {
    target: { left, top, width, height, borderRadius },
    opensUp,
  };
}

/**
 * Drop-up selector that emerges physically out of its trigger pill on `SPRING_PEEK`
 * and retracts back into it on close, matching `OriginMorphPopover`.
 */
export function OriginMorphDropUp<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  clearAboveRef,
  menuWidth = 236,
  menuRadius = 16,
  gap = 8,
}: OriginMorphDropUpProps<T>) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<MorphRect | null>(null);
  const [clearAboveTop, setClearAboveTop] = useState<number | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(() => options.length * 50 + 12);
  const [focusIdx, setFocusIdx] = useState(0);
  const [rollDir, setRollDir] = useState<1 | -1>(1);
  const wheelAccumRef = useRef(0);
  const wheelLastStepRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const reduced = prefersReducedMotion();

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  const stepOption = useCallback(
    (delta: 1 | -1) => {
      if (options.length <= 1) return;
      const currentIdx = Math.max(0, options.findIndex((opt) => opt.value === value));
      const nextIdx = (currentIdx + delta + options.length) % options.length;
      const nextOpt = options[nextIdx];
      if (!nextOpt) return;
      setRollDir(delta);
      setFocusIdx(nextIdx);
      onChange(nextOpt.value);
    },
    [onChange, options, value],
  );

  useEffect(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl || options.length <= 1) return;

    const handleWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 0.5) return;
      event.preventDefault();
      event.stopPropagation();

      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
      }, WHEEL_RESET_MS);

      const now = performance.now();
      if (now - wheelLastStepRef.current < WHEEL_COOLDOWN_MS) return;

      // Reset accumulator if the user reverses scroll direction mid-gesture.
      if (wheelAccumRef.current !== 0 && Math.sign(event.deltaY) !== Math.sign(wheelAccumRef.current)) {
        wheelAccumRef.current = 0;
      }

      wheelAccumRef.current += event.deltaY;
      if (Math.abs(wheelAccumRef.current) >= WHEEL_STEP_THRESHOLD) {
        const direction: 1 | -1 = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        wheelLastStepRef.current = now;
        stepOption(direction);
      }
    };

    triggerEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      triggerEl.removeEventListener("wheel", handleWheel);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
    };
  }, [options.length, stepOption]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const toggleMenu = () => {
    if (open) {
      closeMenu(false);
      return;
    }
    const rect = measureTriggerMorphRect(triggerRef.current);
    if (rect) setAnchorRect(rect);
    const boundaryTop = clearAboveRef?.current?.getBoundingClientRect().top;
    setClearAboveTop(typeof boundaryTop === "number" ? boundaryTop : null);
    setFocusIdx(Math.max(0, options.findIndex((opt) => opt.value === value)));
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open || !innerRef.current) return;
    const node = innerRef.current;

    const updateHeight = () => {
      const next = Math.ceil(node.scrollHeight);
      if (next > 0) {
        setMeasuredHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
      }
    };

    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;

    const syncAnchor = () => {
      const next = measureTriggerMorphRect(triggerRef.current);
      if (next) setAnchorRect(next);
      const boundaryTop = clearAboveRef?.current?.getBoundingClientRect().top;
      setClearAboveTop(typeof boundaryTop === "number" ? boundaryTop : null);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      closeMenu(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setFocusIdx((idx) => (idx + 1) % options.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setFocusIdx((idx) => (idx - 1 + options.length) % options.length);
      } else if (event.key === "Home") {
        event.preventDefault();
        setFocusIdx(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setFocusIdx(options.length - 1);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const opt = options[focusIdx];
        if (opt) {
          onChange(opt.value);
          closeMenu(true);
        }
      } else if (event.key === "Tab") {
        closeMenu(false);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", syncAnchor);
    window.addEventListener("scroll", syncAnchor, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", syncAnchor);
      window.removeEventListener("scroll", syncAnchor, true);
    };
  }, [clearAboveRef, closeMenu, focusIdx, onChange, open, options]);

  const placement =
    anchorRect !== null
      ? computeDropUpRect(anchorRect, menuWidth, measuredHeight, menuRadius, gap, clearAboveTop)
      : null;

  const scaleInit =
    anchorRect !== null
      ? {
          scaleX: Math.max(0.12, anchorRect.width / Math.max(menuWidth, 1)),
          scaleY: Math.max(0.12, anchorRect.height / Math.max(measuredHeight, 1)),
        }
      : { scaleX: 1, scaleY: 1 };

  const scalerAnchorStyle = placement?.opensUp
    ? { bottom: 0, left: 0, transformOrigin: "bottom left" as const }
    : { top: 0, left: 0, transformOrigin: "top left" as const };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}: ${selected?.label ?? value}`}
        title="Click to choose or scroll to switch"
        className={`origin-dropup-trigger pressable${open ? " origin-dropup-trigger--open" : ""}`}
        onClick={toggleMenu}
      >
        <span className="origin-dropup-trigger-slot">
          <AnimatePresence mode="popLayout" initial={false} custom={rollDir}>
            <motion.span
              key={selected?.value ?? value}
              className="origin-dropup-trigger-content"
              custom={rollDir}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: rollDir * 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: rollDir * -8 }}
              transition={reduced ? { duration: 0.08 } : ROLL_TRANSITION}
            >
              {selected?.icon && (
                <span className="origin-dropup-trigger-icon" aria-hidden="true">
                  {selected.icon}
                </span>
              )}
              <span>{selected?.label}</span>
            </motion.span>
          </AnimatePresence>
        </span>
        <ChevronUp
          size={13}
          className={`origin-dropup-chevron${open ? " origin-dropup-chevron--open" : ""}`}
          aria-hidden="true"
        />
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && anchorRect && placement && (
              <motion.div
                key="origin-morph-dropup"
                ref={popoverRef}
                role="listbox"
                aria-label={ariaLabel}
                className="origin-morph-popover origin-dropup-menu"
                style={{ zIndex: 910 }}
                initial={
                  reduced
                    ? {
                        left: placement.target.left,
                        top: placement.target.top,
                        width: placement.target.width,
                        height: placement.target.height,
                        borderRadius: placement.target.borderRadius,
                        opacity: 0,
                      }
                    : {
                        left: anchorRect.left,
                        top: anchorRect.top,
                        width: anchorRect.width,
                        height: anchorRect.height,
                        borderRadius: anchorRect.borderRadius,
                        opacity: 1,
                      }
                }
                animate={{
                  left: placement.target.left,
                  top: placement.target.top,
                  width: placement.target.width,
                  height: placement.target.height,
                  borderRadius: placement.target.borderRadius,
                  opacity: 1,
                }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0.1 } }
                    : {
                        left: anchorRect.left,
                        top: anchorRect.top,
                        width: anchorRect.width,
                        height: anchorRect.height,
                        borderRadius: anchorRect.borderRadius,
                        opacity: 0,
                        transition: CLOSE_TRANSITION,
                      }
                }
                transition={reduced ? { duration: 0.12 } : SPRING_PEEK}
              >
                <motion.div
                  className="origin-morph-scaler origin-dropup-scaler"
                  style={{
                    width: menuWidth,
                    height: measuredHeight,
                    ...scalerAnchorStyle,
                  }}
                  initial={reduced ? { scaleX: 1, scaleY: 1 } : scaleInit}
                  animate={{ scaleX: 1, scaleY: 1 }}
                  exit={
                    reduced
                      ? { scaleX: 1, scaleY: 1, transition: { duration: 0.1 } }
                      : { ...scaleInit, transition: CLOSE_TRANSITION }
                  }
                  transition={reduced ? { duration: 0.12 } : SPRING_PEEK}
                >
                  <div ref={innerRef} className="origin-dropup-inner">
                    {options.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isFocused = idx === focusIdx;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`origin-dropup-option${isSelected ? " origin-dropup-option--selected" : ""}${isFocused ? " origin-dropup-option--focused" : ""}`}
                          onPointerEnter={() => setFocusIdx(idx)}
                          onClick={() => {
                            onChange(opt.value);
                            closeMenu(true);
                          }}
                        >
                          {opt.icon && (
                            <span className="origin-dropup-option-icon" aria-hidden="true">
                              {opt.icon}
                            </span>
                          )}
                          <span className="origin-dropup-option-copy">
                            <span className="origin-dropup-option-label">{opt.label}</span>
                            {opt.description && (
                              <span className="origin-dropup-option-desc">{opt.description}</span>
                            )}
                          </span>
                          <span className="origin-dropup-option-check" aria-hidden="true">
                            {isSelected && <Check size={13} strokeWidth={2.5} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
