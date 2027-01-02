import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { glassPanelVariants } from "../../lib/motion";
import { useOverlayLayer } from "../../lib/useOverlayLayer";

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface DropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  prefix?: string;
  pill?: boolean;
  ariaLabel: string;
}

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  prefix,
  pill = false,
  ariaLabel,
}: DropdownProps<T>) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);
  const [anchor, setAnchor] = useState<{ top: number; left: number; origin: string; width: number }>({
    top: 0,
    left: 0,
    origin: "top left",
    width: 176,
  });

  useOverlayLayer({
    open,
    onEscape: () => {
      setOpen(false);
      triggerRef.current?.focus();
    },
    containerRef: menuRef,
    restoreFocus: true,
    lockScroll: false,
  });

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  const computeAnchor = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estHeight = Math.min(options.length * 36 + 14, 280);
    const openUp = rect.bottom + estHeight > window.innerHeight - 12 && rect.top > estHeight;
    const alignRight = rect.left + 190 > window.innerWidth - 12;
    setAnchor({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: alignRight ? rect.right - Math.max(rect.width, 180) : rect.left,
      origin: `${openUp ? "bottom" : "top"} ${alignRight ? "right" : "left"}`,
      width: Math.max(rect.width, 180),
    });
  }, [options.length]);

  const toggle = () => {
    if (!open) {
      computeAnchor();
      setFocusIdx(Math.max(0, options.findIndex((opt) => opt.value === value)));
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setFocusIdx((idx) => (idx + 1) % options.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setFocusIdx((idx) => (idx - 1 + options.length) % options.length);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const opt = options[focusIdx];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [focusIdx, onChange, open, options]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={`dropdown-trigger pressable${pill ? " dropdown-trigger--pill" : ""}`}
        onClick={toggle}
      >
        {prefix && <span className="muted">{prefix}</span>}
        <span>{selected?.label}</span>
        <ChevronDown
          size={14}
          className={`dropdown-chevron${open ? " dropdown-chevron--open" : ""}`}
          aria-hidden="true"
        />
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                role="listbox"
                aria-label={ariaLabel}
                className="popover-surface"
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={glassPanelVariants}
                style={{
                  top: anchor.top,
                  left: anchor.left,
                  minWidth: anchor.width,
                  transformOrigin: anchor.origin,
                }}
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isFocused = idx === focusIdx;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`popover-option${isSelected ? " popover-option--selected" : ""}${isFocused ? " popover-option--focused" : ""}`}
                      onPointerEnter={() => setFocusIdx(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                    >
                      <span>{opt.label}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {typeof opt.count === "number" && (
                          <span className="count-chip">{opt.count}</span>
                        )}
                        {isSelected && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
