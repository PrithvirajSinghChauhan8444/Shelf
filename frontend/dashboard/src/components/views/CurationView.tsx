import { CheckCircle2, Clock, X } from "lucide-react";
import { useMemo, useState } from "react";
import { fileName, formatBytes, shortHash } from "../../lib/format";
import type {
  CurationInsight,
  DuplicateGroup,
  FileSummary,
  JobRecord,
  WatchedFolder,
} from "../../types";
import { ConfirmCard } from "../ui/ConfirmCard";

interface CurationViewProps {
  files: FileSummary[];
  folders: WatchedFolder[];
  duplicates: DuplicateGroup[];
  jobs: JobRecord[];
  insights: CurationInsight[];
  onApproveDuplicate: (groupId: string) => void;
  onDismissDuplicate: (groupId: string) => void;
  onOpenSettings: () => void;
}

const JOB_TONE: Record<JobRecord["status"], string> = {
  queued: "signal-pill",
  running: "signal-pill signal-pill--review",
  succeeded: "signal-pill signal-pill--safe",
  failed: "signal-pill signal-pill--risk",
};

export function CurationView({
  files,
  folders,
  duplicates,
  jobs,
  insights,
  onApproveDuplicate,
  onDismissDuplicate,
  onOpenSettings,
}: CurationViewProps) {
  const [dismissedInsights, setDismissedInsights] = useState<string[]>([]);
  const [resolvedGroups, setResolvedGroups] = useState<string[]>([]);

  const totals = useMemo(() => {
    const byType = { image: 0, video: 0, document: 0, audio: 0, other: 0 };
    let totalBytes = 0;
    let localCount = 0;
    for (const file of files) {
      byType[file.file_type] += file.size_bytes;
      totalBytes += file.size_bytes;
      if (file.privacy !== "cloud_allowed") localCount += 1;
    }
    const reclaimBytes = duplicates
      .filter((g) => !resolvedGroups.includes(g.id))
      .reduce((sum, g) => sum + g.reclaim_bytes, 0);
    return { byType, totalBytes, localCount, reclaimBytes };
  }, [duplicates, files, resolvedGroups]);

  const fileMap = useMemo(() => new Map(files.map((item) => [item.id, item])), [files]);

  const activeInsights = insights.filter((ins) => !dismissedInsights.includes(ins.id));
  const pendingDuplicates = duplicates.filter((g) => !resolvedGroups.includes(g.id));

  const ringData = [
    { label: "Videos", value: totals.byType.video, color: "var(--kind-video)" },
    { label: "Audio", value: totals.byType.audio, color: "var(--kind-audio)" },
    { label: "Photos", value: totals.byType.image, color: "var(--kind-photo)" },
    { label: "Documents", value: totals.byType.document, color: "var(--kind-document)" },
  ];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offsetAcc = 0;

  return (
    <div className="view-stack">
      <div className="section-head">
        <div>
          <h1>Curation & Audit</h1>
          <p className="muted" style={{ fontSize: "0.84375rem" }}>
            Storage breakdown, exact BLAKE3 duplicates, document versions, and worker job trail.
          </p>
        </div>
      </div>

      {/* Single-line 4-column tabular metrics strip (no icons or giant KPI boxes) */}
      <div className="metrics-strip">
        <div className="metric-cell">
          <span className="label-sm">Indexed size</span>
          <span className="metric-value">{formatBytes(totals.totalBytes)}</span>
          <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
            {files.length} files tracked
          </span>
        </div>
        <div className="metric-cell">
          <span className="label-sm">Reclaimable</span>
          <span className="metric-value">{formatBytes(totals.reclaimBytes)}</span>
          <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
            {pendingDuplicates.length} review groups
          </span>
        </div>
        <div className="metric-cell">
          <span className="label-sm">Local privacy</span>
          <span className="metric-value">
            {files.length > 0 ? Math.round((totals.localCount / files.length) * 100) : 100}%
          </span>
          <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
            {totals.localCount} on-device only
          </span>
        </div>
        <div className="metric-cell">
          <span className="label-sm">Jobs completed</span>
          <span className="metric-value">
            {jobs.filter((j) => j.status === "succeeded").length}/{jobs.length}
          </span>
          <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
            Rust + Python pipeline
          </span>
        </div>
      </div>

      {/* Dismissible muted insight strips (inspiration 07) */}
      {activeInsights.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {activeInsights.map((insight) => (
            <div key={insight.id} className="insight-strip">
              <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, flexWrap: "wrap" }}>
                <span
                  className={`signal-pill${insight.tone === "safe" ? " signal-pill--safe" : insight.tone === "review" ? " signal-pill--review" : ""}`}
                >
                  {insight.tone === "safe" ? "Privacy" : insight.tone === "review" ? "Insight" : "Duplicate"}
                </span>
                <span style={{ fontWeight: 600, fontSize: "0.8125rem" }}>{insight.title}</span>
                <span className="muted" style={{ fontSize: "0.78rem" }}>{insight.detail}</span>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                {insight.tone === "safe" && (
                  <button type="button" className="btn btn--sm pressable" onClick={onOpenSettings}>
                    {insight.action_label}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost pressable"
                  aria-label="Dismiss insight"
                  onClick={() => setDismissedInsights((prev) => [...prev, insight.id])}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Storage Donut + Watched Folder Usage */}
      <div className="curation-split">
        <section className="surface-card">
          <div className="section-head">
            <h2>Storage by Kind</h2>
            <span className="count-chip">{formatBytes(totals.totalBytes)}</span>
          </div>
          <div className="storage-row">
            <svg width="136" height="136" viewBox="0 0 136 136" aria-label="Storage breakdown chart">
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="var(--item)"
                strokeWidth="16"
              />
              {totals.totalBytes > 0 &&
                ringData.map((seg) => {
                  const pct = seg.value / totals.totalBytes;
                  const dash = pct * circumference;
                  const currentOffset = offsetAcc;
                  offsetAcc += dash;
                  return (
                    <circle
                      key={seg.label}
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${Math.max(dash - 2, 0)} ${circumference}`}
                      strokeDashoffset={-currentOffset}
                      transform="rotate(-90 68 68)"
                    />
                  );
                })}
              <text
                x="68"
                y="65"
                textAnchor="middle"
                fill="var(--ink-primary)"
                fontSize="16"
                fontWeight="600"
                fontFamily="Figtree, system-ui, sans-serif"
              >
                {formatBytes(totals.totalBytes).replace(" ", "")}
              </text>
              <text
                x="68"
                y="82"
                textAnchor="middle"
                fill="var(--ink-muted)"
                fontSize="10"
                fontFamily="Figtree, system-ui, sans-serif"
              >
                total
              </text>
            </svg>

            <div className="usage-list">
              {ringData.map((seg) => {
                const pct = totals.totalBytes > 0 ? Math.round((seg.value / totals.totalBytes) * 100) : 0;
                return (
                  <div key={seg.label} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 500 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: seg.color }} />
                        {seg.label}
                      </span>
                      <span className="tabular muted">
                        {formatBytes(seg.value)} · {pct}%
                      </span>
                    </div>
                    <div className="usage-bar-track">
                      <div
                        className="usage-bar-fill"
                        style={{ width: `${pct}%`, background: seg.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="surface-card">
          <div className="section-head">
            <h2>Watched Folders</h2>
            <span className="count-chip">{folders.length}</span>
          </div>
          <div className="usage-list">
            {folders.map((folder) => {
              const pct = totals.totalBytes > 0 ? Math.min(100, Math.round((folder.size_bytes / totals.totalBytes) * 100)) : 0;
              return (
                <div key={folder.id} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                    <span className="mono">{folder.path}</span>
                    <span className="tabular muted">
                      {folder.file_count} files · {formatBytes(folder.size_bytes)}
                    </span>
                  </div>
                  <div className="usage-bar-track">
                    <div
                      className="usage-bar-fill"
                      style={{ width: `${Math.max(4, pct)}%`, background: "var(--focus-accent)" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Inline HITL Duplicate & Consolidation Confirmation Cards */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="section-head">
          <h2>Review & Consolidation</h2>
          <span className="count-chip">{pendingDuplicates.length}</span>
        </div>

        {pendingDuplicates.length === 0 ? (
          <div className="empty-card" style={{ padding: "28px 20px" }}>
            <CheckCircle2 size={22} style={{ color: "var(--safe)" }} />
            <h3>Library is tidy</h3>
            <p>All duplicate and version suggestions have been reviewed.</p>
          </div>
        ) : (
          pendingDuplicates.map((group) => {
            const first = fileMap.get(group.file_ids[0]);
            const second = fileMap.get(group.file_ids[1]);
            const label =
              group.kind === "exact"
                ? "Exact BLAKE3"
                : group.kind === "near_duplicate"
                  ? "Near duplicate"
                  : "Document versions";
            return (
              <ConfirmCard
                key={group.id}
                tone={group.kind === "exact" ? "review" : "safe"}
                badge={label}
                title={
                  first
                    ? `${fileName(first.path)} · ${formatBytes(group.reclaim_bytes)} reclaimable`
                    : `${formatBytes(group.reclaim_bytes)} reclaimable`
                }
                description={group.recommendation}
                preview={[
                  {
                    label: "Keep",
                    value: first ? first.path : "Primary copy",
                    mono: true,
                  },
                  {
                    label: group.kind === "versions" ? "Hash" : "Move to Trash",
                    value: second ? second.path : shortHash(group.content_hash),
                    mono: true,
                  },
                ]}
                approveLabel={group.kind === "versions" ? "Keep latest v3" : "Move copy to Trash"}
                onApprove={() => {
                  setResolvedGroups((prev) => [...prev, group.id]);
                  onApproveDuplicate(group.id);
                }}
                onDismiss={() => {
                  setResolvedGroups((prev) => [...prev, group.id]);
                  onDismissDuplicate(group.id);
                }}
              />
            );
          })
        )}
      </section>

      {/* Worker Jobs & Watcher Audit Table (schema.sql jobs table) */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="section-head">
          <h2>Pipeline & Audit Trail</h2>
          <span className="count-chip">{jobs.length}</span>
        </div>
        <div className="table-shell">
          <table className="data-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Kind</th>
                <th>Path</th>
                <th>Source</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Latency</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="mono">{job.id}</td>
                  <td>{job.kind.replace("_", " ")}</td>
                  <td className="mono muted truncate" style={{ maxWidth: 260 }}>
                    {job.file_path}
                  </td>
                  <td style={{ textTransform: "capitalize" }}>{job.source}</td>
                  <td>
                    <span className={JOB_TONE[job.status]}>
                      <span className={`signal-dot${job.status === "running" ? " alive-dot" : ""}`} />
                      {job.status}
                    </span>
                  </td>
                  <td className="tabular muted" style={{ textAlign: "right" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Clock size={12} aria-hidden="true" />
                      {job.duration_ms > 0 ? `${job.duration_ms} ms` : "—"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
