interface ProgressBarProps {
  /** 0-100 for determinate progress; omit for busy/indeterminate state. */
  value?: number;
  label?: string;
  ariaLabel?: string;
  tone?: "accent" | "safe" | "review" | "risk";
  showValue?: boolean;
  compact?: boolean;
}

export function ProgressBar({
  value,
  label,
  ariaLabel,
  tone = "accent",
  showValue = false,
  compact = false,
}: ProgressBarProps) {
  const indeterminate = typeof value !== "number" || Number.isNaN(value);
  const clamped = indeterminate ? undefined : Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={`progress-block${compact ? " progress-block--compact" : ""}`}>
      {(label || (showValue && !indeterminate)) && (
        <div className="progress-meta">
          {label && <span className="label-sm">{label}</span>}
          {showValue && !indeterminate && (
            <span className="label-sm tabular">{clamped}%</span>
          )}
        </div>
      )}
      <div
        className={`progress-track${indeterminate ? " progress-track--indeterminate" : ""}`}
        role="progressbar"
        aria-label={ariaLabel ?? label ?? "Progress"}
        aria-valuemin={indeterminate ? undefined : 0}
        aria-valuemax={indeterminate ? undefined : 100}
        aria-valuenow={clamped}
        aria-valuetext={indeterminate ? "In progress" : `${clamped}%`}
      >
        <span
          className={`progress-fill progress-fill--${tone}`}
          style={indeterminate ? undefined : { width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
