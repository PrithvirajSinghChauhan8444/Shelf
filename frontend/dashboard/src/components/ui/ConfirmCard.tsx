import { Check, X } from "lucide-react";

interface PreviewPair {
  label: string;
  value: string;
  mono?: boolean;
}

interface ConfirmCardProps {
  tone: "review" | "safe" | "risk";
  badge: string;
  title: string;
  description: string;
  preview: [PreviewPair, PreviewPair];
  approveLabel: string;
  dismissLabel?: string;
  onApprove: () => void;
  onDismiss: () => void;
}

/**
 * Inline HITL Safety / Confirmation Card (no blocking modal).
 * Used for duplicate consolidation, cloud opt-in, trash restore, and permanent purge.
 */
export function ConfirmCard({
  tone,
  badge,
  title,
  description,
  preview,
  approveLabel,
  dismissLabel = "Dismiss",
  onApprove,
  onDismiss,
}: ConfirmCardProps) {
  const cardModifier = tone === "review" ? "" : ` confirm-card--${tone}`;
  const pillModifier = ` signal-pill--${tone}`;

  return (
    <article className={`confirm-card${cardModifier}`}>
      <div className="confirm-card-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span className={`signal-pill${pillModifier}`} style={{ alignSelf: "flex-start" }}>
            <span className="signal-dot" aria-hidden="true" />
            {badge}
          </span>
          <h3>{title}</h3>
          <p className="muted" style={{ fontSize: "0.8125rem", maxWidth: "66ch" }}>
            {description}
          </p>
        </div>
      </div>

      <div className="confirm-preview-grid">
        {preview.map((item) => (
          <div key={item.label} className="confirm-preview-cell">
            <span className="label-sm">{item.label}</span>
            <span className={item.mono ? "mono truncate" : "truncate"} style={{ fontWeight: 500 }}>
              {item.value}
            </span>
          </div>
        ))}
      </div>

      <div className="confirm-card-actions">
        <button type="button" className="btn btn--sm btn--ghost pressable" onClick={onDismiss}>
          <X size={13} aria-hidden="true" />
          {dismissLabel}
        </button>
        <button
          type="button"
          className={`btn btn--sm pressable ${tone === "risk" ? "btn--danger" : "btn--primary"}`}
          onClick={onApprove}
        >
          <Check size={13} aria-hidden="true" />
          {approveLabel}
        </button>
      </div>
    </article>
  );
}
