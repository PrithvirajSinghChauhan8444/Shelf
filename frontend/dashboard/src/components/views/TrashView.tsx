import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatShortDate } from "../../lib/format";
import type { TrashRecord } from "../../types";
import { ConfirmCard } from "../ui/ConfirmCard";
import { KindBadge } from "../ui/KindBadge";

interface TrashViewProps {
  items: TrashRecord[];
  onRestore: (fileId: number) => void;
  onPurge: (fileId: number) => void;
}

export function TrashView({ items, onRestore, onPurge }: TrashViewProps) {
  const [confirmPurgeId, setConfirmPurgeId] = useState<number | null>(null);
  const purgeTarget = items.find((item) => item.file_id === confirmPurgeId) ?? null;

  return (
    <div className="view-stack">
      <div className="section-head">
        <div>
          <h1>Trash & Recovery</h1>
          <p className="muted" style={{ fontSize: "0.84375rem" }}>
            Soft-deleted files stay recoverable for 30 days before permanent removal.
          </p>
        </div>
        <span className="count-chip">{items.length}</span>
      </div>

      {purgeTarget && (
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
          onApprove={() => {
            onPurge(purgeTarget.file_id);
            setConfirmPurgeId(null);
          }}
          onDismiss={() => setConfirmPurgeId(null)}
        />
      )}

      {items.length === 0 ? (
        <div className="empty-card">
          <KindBadge kind="other" size="lg" />
          <h3>Trash is empty</h3>
          <p>Files moved to Trash stay here safely before permanent purge.</p>
        </div>
      ) : (
        <div className="table-shell">
          <table className="data-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Original path</th>
                <th style={{ textAlign: "right" }}>Size</th>
                <th style={{ textAlign: "right" }}>Trashed</th>
                <th style={{ textAlign: "right" }}>Auto-purge</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.file_id}>
                  <td>
                    <span className="file-row-name">
                      <KindBadge kind={item.file_type} size="sm" />
                      <span className="truncate">{item.name}</span>
                    </span>
                  </td>
                  <td className="mono muted truncate" style={{ maxWidth: 260 }}>
                    {item.original_path}
                  </td>
                  <td className="tabular" style={{ textAlign: "right" }}>
                    {formatBytes(item.size_bytes)}
                  </td>
                  <td className="tabular muted" style={{ textAlign: "right" }}>
                    {formatShortDate(item.trashed_at)}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <span className="signal-pill tabular">{item.days_left}d left</span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn--sm pressable"
                        onClick={() => onRestore(item.file_id)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        Restore
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost pressable"
                        aria-label={`Permanently delete ${item.name}`}
                        onClick={() => setConfirmPurgeId(item.file_id)}
                        style={{ color: "var(--risk)" }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
