import { motion } from "motion/react";
import type { ReactNode } from "react";
import { SPRING_BOUNCY } from "../../lib/motion";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  id: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  fullWidth?: boolean;
  /** Use "inline" inside morphing/scaled popovers so the active fill stays on the button itself. */
  highlightMode?: "spring" | "inline";
}

export function SegmentedControl<T extends string>({
  id,
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
  highlightMode = "spring",
}: SegmentedControlProps<T>) {
  const inlineHighlight = highlightMode === "inline";

  return (
    <div
      className={`segmented${fullWidth ? " segmented--full" : ""}${inlineHighlight ? " segmented--inline" : ""}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`segmented-item${active ? " segmented-item--active" : ""}`}
            onClick={() => onChange(option.value)}
          >
            {active && !inlineHighlight && (
              <motion.span
                layoutId={`segmented-capsule-${id}`}
                className="segmented-capsule"
                transition={SPRING_BOUNCY}
              />
            )}
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
