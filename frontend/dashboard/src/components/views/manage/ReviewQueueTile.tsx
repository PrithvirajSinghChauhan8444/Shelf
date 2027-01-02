import { Check, CheckCircle2, X } from "lucide-react";
import { fileName, formatBytes, shortHash } from "../../../lib/format";
import type { DuplicateGroup, FileSummary } from "../../../types";

interface ReviewQueueTileProps {
  groups: DuplicateGroup[];
  fileMap: Map<number, FileSummary>;
  onApprove: (groupId: string) => void;
  onDismiss: (groupId: string) => void;
}

const KIND_LABEL: Record<DuplicateGroup["kind"], string> = {
  exact: "Exact BLAKE3",
  near_duplicate: "Near duplicate",
  versions: "Document versions",
};

export function ReviewQueueTile({
  groups,
  fileMap,
  onApprove,
  onDismiss,
}: ReviewQueueTileProps) {
  return (
    <section className="manage-tile manage-tile--review" aria-labelledby="manage-review-title">
      <div className="manage-tile-head">
        <h2 id="manage-review-title">Review queue</h2>
        <span className="count-chip">{groups.length}</span>
      </div>

      {groups.length === 0 ? (
        <div className="manage-tile-empty">
          <CheckCircle2 size={20} style={{ color: "var(--safe)" }} aria-hidden="true" />
          <span className="manage-empty-title">Library is tidy</span>
          <p className="muted">All duplicate and version suggestions have been reviewed.</p>
        </div>
      ) : (
        <div className="manage-tile-list">
          {groups.map((group) => {
            const first = fileMap.get(group.file_ids[0]);
            const second = fileMap.get(group.file_ids[1]);
            const isExact = group.kind === "exact";
            const isVersions = group.kind === "versions";
            return (
              <article key={group.id} className="manage-review-item">
                <div className="manage-review-head">
                  <span
                    className={`signal-pill${isExact ? " signal-pill--review" : isVersions ? " signal-pill--safe" : " signal-pill--review"}`}
                  >
                    <span className="signal-dot" aria-hidden="true" />
                    {KIND_LABEL[group.kind]}
                  </span>
                  <span className="manage-review-name">
                    {first ? fileName(first.path) : "Review group"}
                  </span>
                  <span className="manage-review-reclaim tabular muted">
                    {formatBytes(group.reclaim_bytes)} reclaimable
                  </span>
                </div>

                <p className="manage-review-desc muted">{group.recommendation}</p>

                <div className="manage-review-paths">
                  <div className="manage-review-path">
                    <span className="label-sm">Keep</span>
                    <span className="mono">{first ? first.path : "Primary copy"}</span>
                  </div>
                  <div className="manage-review-path">
                    <span className="label-sm">{isVersions ? "Hash" : "Move to Trash"}</span>
                    <span className="mono">
                      {second ? second.path : shortHash(group.content_hash)}
                    </span>
                  </div>
                </div>

                <div className="manage-review-actions">
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost pressable"
                    onClick={() => onDismiss(group.id)}
                  >
                    <X size={12} aria-hidden="true" />
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary pressable"
                    onClick={() => onApprove(group.id)}
                  >
                    <Check size={12} aria-hidden="true" />
                    {isVersions ? "Keep latest v3" : "Move copy to Trash"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
