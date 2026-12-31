import { motion } from "motion/react";
import { SPRING_BOUNCY } from "../../lib/motion";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, ariaLabel, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`switch pressable${checked ? " switch--on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <motion.span
        className="switch-thumb"
        animate={{ x: checked ? 16 : 0 }}
        transition={SPRING_BOUNCY}
      />
    </button>
  );
}
