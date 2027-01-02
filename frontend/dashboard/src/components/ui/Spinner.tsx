import type { CSSProperties } from "react";

interface SpinnerProps {
  size?: number;
  label?: string;
  className?: string;
  /** Inline spinner hides the visually-hidden label wrapper padding. */
  inline?: boolean;
}

export function Spinner({ size = 16, label = "Loading", className = "", inline = true }: SpinnerProps) {
  const style: CSSProperties = { width: size, height: size };
  return (
    <span
      className={`spinner-wrap${inline ? " spinner-wrap--inline" : ""}${className ? ` ${className}` : ""}`}
      role="status"
      aria-live="polite"
    >
      <span className="spinner" style={style} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
