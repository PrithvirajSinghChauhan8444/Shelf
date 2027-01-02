import { Lightbulb, Sparkles, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { readStorageValue, writeStorageValue } from "../../lib/preferences";

interface DismissibleCalloutProps {
  storageKey: string;
  title: string;
  children: ReactNode;
  tone?: "tip" | "whats-new" | "coach";
  action?: { label: string; onClick: () => void };
  icon?: ReactNode;
  className?: string;
}

/**
 * Contextual help / "What's New" / coach-mark callout whose dismissal persists
 * in localStorage under a stable key.
 */
export function DismissibleCallout({
  storageKey,
  title,
  children,
  tone = "tip",
  action,
  icon,
  className = "",
}: DismissibleCalloutProps) {
  const [dismissed, setDismissed] = useState(() => readStorageValue(storageKey) === "dismissed");
  if (dismissed) return null;

  const dismiss = () => {
    writeStorageValue(storageKey, "dismissed");
    setDismissed(true);
  };

  return (
    <aside className={`callout callout--${tone}${className ? ` ${className}` : ""}`} aria-label={title}>
      <span className="callout-icon">
        {icon ?? (tone === "whats-new" ? <Sparkles size={15} aria-hidden="true" /> : <Lightbulb size={15} aria-hidden="true" />)}
      </span>
      <div className="callout-body">
        <strong className="callout-title">{title}</strong>
        <div className="callout-text">{children}</div>
        {action && (
          <button type="button" className="btn btn--sm pressable callout-action" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        className="btn btn--icon-sm btn--ghost pressable callout-dismiss"
        aria-label={`Dismiss ${title}`}
        onClick={dismiss}
      >
        <X size={13} />
      </button>
    </aside>
  );
}
