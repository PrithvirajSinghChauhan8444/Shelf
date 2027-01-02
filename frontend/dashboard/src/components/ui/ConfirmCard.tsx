import { Check, ShieldAlert, X } from "lucide-react";
import { useState } from "react";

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
  /** When set, the destructive action stays disabled until the user types this phrase. */
  confirmText?: string;
  onApprove: () => void;
  onDismiss: () => void;
}

/**
 * Inline HITL Safety / Confirmation Card (no blocking modal).
 * Used for duplicate consolidation, cloud opt-in, trash restore, and permanent purge.
 * Permanent purge can require type-to-confirm as a deliberate safeguard.
 */
export function ConfirmCard({
  tone,
  badge,
  title,
  description,
  preview,
  approveLabel,
  dismissLabel = "Dismiss",
  confirmText,
  onApprove,
  onDismiss,
}: ConfirmCardProps) {
  const [typedConfirm, setTypedConfirm] = useState("");
  const cardModifier = tone === "review" ? "" : ` confirm-card--${tone}`;
  const pillModifier = ` signal-pill--${tone}`;
  const confirmSatisfied = !confirmText || typedConfirm.trim() === confirmText;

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

      {confirmText && (
        <label className="confirm-type-field" htmlFor="confirm-card-type-input">
          <span className="label-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ShieldAlert size={12} aria-hidden="true" />
            Type <code className="mono">{confirmText}</code> to confirm permanent deletion
          </span>
          <input
            id="confirm-card-type-input"
            type="text"
            className="input mono"
            value={typedConfirm}
            autoComplete="off"
            onChange={(event) => setTypedConfirm(event.target.value)}
            placeholder={confirmText}
            aria-describedby="confirm-card-type-hint"
          />
          <span id="confirm-card-type-hint" className="muted" style={{ fontSize: "0.72rem" }}>
            This safeguard prevents accidental irreversible removal.
          </span>
        </label>
      )}

      <div className="confirm-card-actions">
        <button type="button" className="btn btn--sm btn--ghost pressable" onClick={onDismiss}>
          <X size={13} aria-hidden="true" />
          {dismissLabel}
        </button>
        <button
          type="button"
          className={`btn btn--sm pressable ${tone === "risk" ? "btn--danger" : "btn--primary"}`}
          disabled={!confirmSatisfied}
          aria-describedby="confirm-card-type-hint"
          onClick={onApprove}
        >
          <Check size={13} aria-hidden="true" />
          {approveLabel}
        </button>
      </div>
    </article>
  );
}
