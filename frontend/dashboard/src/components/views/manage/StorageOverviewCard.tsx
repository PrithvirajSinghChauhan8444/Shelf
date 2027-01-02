import { ShieldCheck } from "lucide-react";
import { formatBytes } from "../../../lib/format";
import type { FileType, WatchedFolder } from "../../../types";

interface StorageTotals {
  byType: Record<FileType, number>;
  totalBytes: number;
  localCount: number;
  reclaimBytes: number;
}

interface StorageOverviewCardProps {
  totals: StorageTotals;
  folders: WatchedFolder[];
  fileCount: number;
}

const OUTER_RADIUS = 68;
const OUTER_CIRCUMFERENCE = 2 * Math.PI * OUTER_RADIUS;
const INNER_RADIUS = 48;
const INNER_CIRCUMFERENCE = 2 * Math.PI * INNER_RADIUS;

const KIND_ROWS: Array<{ type: FileType; label: string; color: string }> = [
  { type: "video", label: "Videos", color: "var(--kind-video)" },
  { type: "audio", label: "Audio", color: "var(--kind-audio)" },
  { type: "image", label: "Photos", color: "var(--kind-photo)" },
  { type: "document", label: "Documents", color: "var(--kind-document)" },
  { type: "other", label: "Other", color: "var(--kind-other)" },
];

export function StorageOverviewCard({
  totals,
  folders,
  fileCount,
}: StorageOverviewCardProps) {
  const localPct = fileCount > 0 ? Math.round((totals.localCount / fileCount) * 100) : 100;
  const kinds = KIND_ROWS.filter(
    (kind) => kind.type !== "other" || totals.byType.other > 0,
  );
  const totalForRatio = totals.totalBytes > 0 ? totals.totalBytes : 1;
  const localRatio = fileCount > 0 ? totals.localCount / fileCount : 1;

  let outerOffset = 0;
  const ringSegments = kinds.map((kind) => {
    const value = totals.byType[kind.type];
    const ratio = value / totalForRatio;
    const dash = ratio * OUTER_CIRCUMFERENCE;
    const offset = outerOffset;
    outerOffset += dash;
    return { ...kind, value, ratio, dash, offset };
  });

  return (
    <section
      className="manage-tile manage-tile--storage"
      aria-labelledby="manage-storage-title"
    >
      <div className="manage-tile-head">
        <h2 id="manage-storage-title">Storage</h2>
        <span className="count-chip tabular">{fileCount} files</span>
      </div>

      <div className="manage-storage-summary">
        <div className="manage-storage-total-block">
          <span className="label-sm">Indexed size</span>
          <span className="manage-storage-total tabular">
            {formatBytes(totals.totalBytes)}
          </span>
        </div>
        <div className="manage-storage-side-stats">
          <div className="manage-storage-mini">
            <span className="label-sm">Reclaimable</span>
            <span className="manage-storage-mini-value tabular">
              {formatBytes(totals.reclaimBytes)}
            </span>
          </div>
          <div className="manage-storage-mini">
            <span className="label-sm">Local-only</span>
            <span className="manage-storage-mini-value tabular">{localPct}%</span>
          </div>
        </div>
      </div>

      <div
        className="manage-storage-bar"
        role="img"
        aria-label="Storage used by file kind"
      >
        {ringSegments.map((segment) => (
          <span
            key={segment.type}
            className="manage-storage-bar-seg"
            style={{
              flexGrow: segment.value,
              background: segment.color,
            }}
          />
        ))}
      </div>

      <div className="manage-storage-visual">
        <svg
          className="manage-storage-rings"
          viewBox="0 0 180 180"
          role="img"
          aria-label="Concentric storage breakdown by kind and local-only share"
        >
          <circle
            cx="90"
            cy="90"
            r={OUTER_RADIUS}
            fill="none"
            stroke="var(--item)"
            strokeWidth="16"
          />
          {ringSegments.map((segment) => (
            <circle
              key={segment.type}
              cx="90"
              cy="90"
              r={OUTER_RADIUS}
              fill="none"
              stroke={segment.color}
              strokeWidth="16"
              strokeDasharray={`${Math.max(segment.dash - 2, 0.6)} ${OUTER_CIRCUMFERENCE}`}
              strokeDashoffset={-segment.offset}
              transform="rotate(-90 90 90)"
            />
          ))}
          <circle
            cx="90"
            cy="90"
            r={INNER_RADIUS}
            fill="none"
            stroke="var(--item)"
            strokeWidth="9"
          />
          <circle
            cx="90"
            cy="90"
            r={INNER_RADIUS}
            fill="none"
            stroke="var(--focus-accent)"
            strokeOpacity="0.82"
            strokeWidth="9"
            strokeDasharray={`${Math.max(localRatio * INNER_CIRCUMFERENCE - 1.5, 0.6)} ${INNER_CIRCUMFERENCE}`}
            transform="rotate(-90 90 90)"
          />
          <text
            x="90"
            y="88"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="16"
            fontWeight="600"
            fontFamily="Figtree, system-ui, sans-serif"
          >
            {formatBytes(totals.totalBytes).replace(" ", "")}
          </text>
          <text
            x="90"
            y="104"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="9"
            fontFamily="Figtree, system-ui, sans-serif"
          >
            indexed
          </text>
        </svg>

        <div className="manage-storage-legend">
          {ringSegments.map((segment) => {
            const pct = Math.round(segment.ratio * 100);
            return (
              <div key={segment.type} className="manage-storage-legend-row">
                <span className="manage-storage-legend-label">
                  <span
                    className="manage-storage-dot"
                    style={{ background: segment.color }}
                  />
                  {segment.label}
                </span>
                <span className="manage-storage-legend-value tabular">
                  <span>{formatBytes(segment.value)}</span>
                  <span className="manage-storage-legend-pct">{pct}%</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="manage-storage-folders">
        <div className="manage-storage-folders-head">
          <h3>Watched folders</h3>
          <span className="count-chip">{folders.length}</span>
        </div>
        {folders.length === 0 ? (
          <p className="muted manage-inline-empty">No watched folders configured.</p>
        ) : (
          <div className="manage-folder-grid">
            {folders.map((folder) => {
              const pct =
                totals.totalBytes > 0
                  ? Math.min(100, Math.round((folder.size_bytes / totals.totalBytes) * 100))
                  : 0;
              return (
                <div key={folder.id} className="manage-folder-row">
                  <div className="manage-folder-row-top">
                    <span className="mono manage-folder-path">{folder.path}</span>
                    <span className="tabular muted">{folder.file_count} files</span>
                  </div>
                  <div className="manage-folder-row-meta">
                    <div className="usage-bar-track">
                      <div
                        className="usage-bar-fill"
                        style={{
                          width: `${Math.max(4, pct)}%`,
                          background: "var(--focus-accent)",
                        }}
                      />
                    </div>
                    <span className="tabular muted">{formatBytes(folder.size_bytes)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="manage-tile-foot muted tabular">
        <span className="manage-foot-privacy">
          <ShieldCheck size={12} aria-hidden="true" />
          {localPct}% local-only
        </span>
        <span>{totals.localCount} on-device</span>
      </div>
    </section>
  );
}
