import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { ReactNode } from "react";

export type BannerTone = "info" | "safe" | "review" | "risk";

interface BannerProps {
  tone?: BannerTone;
  title?: string;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
  dismissLabel?: string;
  live?: "polite" | "assertive";
  icon?: ReactNode;
  className?: string;
}

const TONE_ICON: Record<BannerTone, ReactNode> = {
  info: <Info size={15} aria-hidden="true" />,
  safe: <CheckCircle2 size={15} aria-hidden="true" />,
  review: <AlertTriangle size={15} aria-hidden="true" />,
  risk: <AlertTriangle size={15} aria-hidden="true" />,
};

/** Persistent inline system notice / reconnect banner. */
export function Banner({
  tone = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel = "Dismiss notice",
  live,
  icon,
  className = "",
}: BannerProps) {
  return (
    <div
      className={`banner banner--${tone}${className ? ` ${className}` : ""}`}
      role={tone === "risk" || live === "assertive" ? "alert" : "status"}
      aria-live={live ?? (tone === "risk" ? "assertive" : "polite")}
    >
      <span className="banner-icon">{icon ?? TONE_ICON[tone]}</span>
      <div className="banner-content">
        {title && <strong className="banner-title">{title}</strong>}
        <div className="banner-message">{children}</div>
      </div>
      {action && (
        <button type="button" className="btn btn--sm pressable banner-action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          className="btn btn--icon-sm btn--ghost pressable banner-dismiss"
          aria-label={dismissLabel}
          onClick={onDismiss}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
