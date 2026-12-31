import { Monitor, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { SPRING_BOUNCY } from "../../lib/motion";
import { recordThemeOriginFromElement } from "../../lib/theme";
import type { ThemePreference } from "../../types";

interface ThemeToggleProps {
  id: string;
  value: ThemePreference;
  onChange: (pref: ThemePreference) => void;
  compact?: boolean;
  fullWidth?: boolean;
  /** Use "inline" inside morphing/scaled popovers so the active fill stays on the button itself. */
  highlightMode?: "spring" | "inline";
}

const OPTIONS: Array<{ value: ThemePreference; label: string; Icon: typeof Sun }> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "Auto", Icon: Monitor },
];

export function ThemeToggle({
  id,
  value,
  onChange,
  compact = false,
  fullWidth = false,
  highlightMode = "spring",
}: ThemeToggleProps) {
  const inlineHighlight = highlightMode === "inline";

  return (
    <div
      className={`segmented${fullWidth ? " segmented--full" : ""}${inlineHighlight ? " segmented--inline" : ""}`}
      role="tablist"
      aria-label="Theme appearance"
    >
      {OPTIONS.map(({ value: optionValue, label, Icon }) => {
        const active = optionValue === value;
        return (
          <button
            key={optionValue}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={label}
            className={`segmented-item${active ? " segmented-item--active" : ""}`}
            onClick={(event) => {
              recordThemeOriginFromElement(event.currentTarget);
              onChange(optionValue);
            }}
          >
            {active && !inlineHighlight && (
              <motion.span
                layoutId={`segmented-capsule-${id}`}
                className="segmented-capsule"
                transition={SPRING_BOUNCY}
              />
            )}
            <motion.span
              style={{ display: "inline-flex" }}
              animate={{
                rotate: active && optionValue === "light" ? 90 : active && optionValue === "dark" ? -18 : 0,
                scale: active ? 1.08 : 1,
              }}
              transition={SPRING_BOUNCY}
            >
              <Icon size={13} strokeWidth={2} aria-hidden="true" />
            </motion.span>
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
