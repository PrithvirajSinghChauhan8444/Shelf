import type { ReactNode } from "react";

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  primary?: boolean;
  icon?: ReactNode;
}

interface EmptyStateProps {
  icon?: ReactNode;
  eyebrow?: string;
  title: string;
  description: ReactNode;
  actions?: EmptyStateAction[];
  tone?: "neutral" | "zero" | "error" | "not-found";
  children?: ReactNode;
  className?: string;
}

/**
 * Shared empty / zero / no-results / not-found / error panel. Explains why the
 * surface is empty and always offers a path forward.
 */
export function EmptyState({
  icon,
  eyebrow,
  title,
  description,
  actions = [],
  tone = "neutral",
  children,
  className = "",
}: EmptyStateProps) {
  return (
    <div className={`empty-card empty-card--${tone}${className ? ` ${className}` : ""}`}>
      {icon && <div className="empty-state-icon">{icon}</div>}
      {eyebrow && <span className="signal-pill">{eyebrow}</span>}
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
      {actions.length > 0 && (
        <div className="empty-state-actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={`btn pressable${action.primary ? " btn--primary" : ""}`}
              onClick={action.onClick}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
