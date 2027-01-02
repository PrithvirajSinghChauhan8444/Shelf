import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatShortDate } from "../../../lib/format";
import type { TrashRecord } from "../../../types";
import { ConfirmCard } from "../../ui/ConfirmCard";
import { KindBadge } from "../../ui/KindBadge";
import { Tooltip } from "../../ui/Tooltip";

interface ManageTrashPanelProps {
  items: TrashRecord[];
  onRestore: (fileId: number) => void;
  onPurge: (fileId: number) => void;
}

/**
 * Library-style Trash section: file cards are arranged in a wrapping grid with
 * restore and permanent-delete actions, so growing Trash flows down the page.
 */
export function ManageTrashPanel({ items, onRestore, onPurge }: ManageTrashPanelProps) {
  const [confirmPurgeId, setConfirmPurgeId] = useState<number | null>(null);
  const purgeTarget = items.find((item) => item.file_id === confirmPurgeId) ?? null;
  const totalBytes = items.reduce((sum, item) => sum + item.size_bytes, 0);
  const soonestDaysLeft =
    items.length > 0 ? Math.min(...items.map((item) => item.days_left)) : null;

  return (
    <section className="manage-trash-zone" aria-labelledby="manage-trash-title">
      <div className="manage-zone-head">
        <span className="manage-zone-title">
          <span className="manage-zone-icon manage-zone-icon--risk" aria-hidden="true">
            <Trash2 size={13} />
          </span>
          <h2 id="manage-trash-title">Trash</h2>
          <span className="count-chip">{items.length}</span>
        </span>
        <span className="manage-zone-meta tabular">
          {formatBytes(totalBytes)} recoverable
          {soonestDaysLeft !== null ? ` · next purge ${soonestDaysLeft}d` : " · 30-day recovery"}
        </span>
      </div>

      <div className="manage-trash-panel">
        {purgeTarget ? (
          <div className="manage-trash-confirm-wrap">
            <ConfirmCard
              tone="risk"
              badge="Irreversible"
              title={`Permanently delete ${purgeTarget.name}?`}
              description="This removes the cached thumbnail, SQLite metadata row, and original file from disk. This action cannot be undone."
              preview={[
                { label: "Original path", value: purgeTarget.original_path, mono: true },
                { label: "Size", value: formatBytes(purgeTarget.size_bytes) },
              ]}
              approveLabel="Delete forever"
              dismissLabel="Cancel"
              confirmText="DELETE"
              onApprove={() => {
                onPurge(purgeTarget.file_id);
                setConfirmPurgeId(null);
              }}
              onDismiss={() => setConfirmPurgeId(null)}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="manage-trash-empty">
            <span className="manage-trash-empty-icon" aria-hidden="true">
              <Trash2 size={18} />
            </span>
            <span className="manage-empty-title">Trash is empty</span>
            <p className="muted">Files moved to Trash stay recoverable for 30 days.</p>
          </div>
        ) : (
          <>
            <div className="manage-trash-grid">
              {items.map((item) => (
                <article key={item.file_id} className="trash-card">
                  <div className="trash-card-media">
                    {item.thumbnail_url ? (
                      <img src={item.thumbnail_url} alt="" loading="lazy" />
                    ) : (
                      <span className="trash-card-fallback">
                        <KindBadge kind={item.file_type} size="lg" />
                      </span>
                    )}
                    <div className="trash-card-overlay">
                      <span className="signal-pill tabular trash-days-pill">
                        {item.days_left}d left
                      </span>
                      <KindBadge kind={item.file_type} size="sm" />
                    </div>
                  </div>
                  <div className="trash-card-body">
                    <span className="trash-card-name">{item.name}</span>
                    <span className="trash-card-path mono">{item.original_path}</span>
                    <div className="trash-card-meta tabular muted">
                      <span>{formatBytes(item.size_bytes)}</span>
                      <span>Trashed {formatShortDate(item.trashed_at)}</span>
                    </div>
                    <div className="trash-card-actions">
                      <button
                        type="button"
                        className="btn btn--sm pressable"
                        onClick={() => onRestore(item.file_id)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        Restore
                      </button>
                      <Tooltip content="Delete forever">
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost pressable manage-trash-purge-btn"
                          aria-label={`Permanently delete ${item.name}`}
                          onClick={() => setConfirmPurgeId(item.file_id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="manage-trash-note muted">
              Auto-purge 30d · Deletion is permanent
            </div>
          </>
        )}
      </div>
    </section>
  );
}
