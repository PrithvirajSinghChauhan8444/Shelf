import { AlertTriangle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

interface ErrorStateProps {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  code?: string;
  actions?: ReactNode;
}

/**
 * Generic server/500-style error state with retry. Never renders stack traces
 * or raw internal diagnostics.
 */
export function ErrorState({
  title = "We couldn’t load this right now",
  description = "The local orchestration service didn’t respond as expected. Your files are untouched. Try again in a moment.",
  onRetry,
  retryLabel = "Retry",
  code,
  actions,
}: ErrorStateProps) {
  return (
    <div className="empty-card empty-card--error" role="alert">
      <span className="empty-state-icon">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>
      {code && <span className="signal-pill signal-pill--risk">{code}</span>}
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="empty-state-actions">
        {onRetry && (
          <button type="button" className="btn btn--primary pressable" onClick={onRetry}>
            <RotateCcw size={13} aria-hidden="true" />
            {retryLabel}
          </button>
        )}
        {actions}
      </div>
    </div>
  );
}
