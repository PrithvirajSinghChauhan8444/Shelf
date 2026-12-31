import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { formatBytes } from "../../lib/format";
import type { NavRoute } from "../../types";
import { KindBadge, kindLabel } from "../ui/KindBadge";
import type { NavPreviewData } from "./navPreviewData";

interface NavHoverWidgetProps {
  route: NavRoute;
  label: string;
  data: NavPreviewData;
}

const MODE_LABEL: Record<string, string> = {
  hybrid: "Hybrid",
  text: "Text",
  semantic: "Semantic",
};

export function NavHoverWidget({ label, data }: NavHoverWidgetProps) {
  return (
    <div className="nav-peek-inner">
      <div className="nav-peek-head">
        <span className="nav-peek-title">{label}</span>
        <span className="nav-peek-open-hint">
          Open
          <ArrowUpRight size={11} aria-hidden="true" />
        </span>
      </div>

      {data.kind === "library" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.totalFiles}</span>
            <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
              items · {formatBytes(data.totalBytes)}
              {data.folderCount > 0 ? ` · ${data.folderCount} folders` : ""}
            </span>
          </div>

          {data.breakdown.length > 0 && (
            <div className="nav-peek-stack-wrap">
              <div className="nav-peek-stack" aria-hidden="true">
                {data.breakdown.map((segment) => (
                  <span
                    key={segment.type}
                    style={{
                      flex: segment.count,
                      background: segment.color,
                    }}
                  />
                ))}
              </div>
              <div className="nav-peek-legend">
                {data.breakdown.slice(0, 3).map((segment) => (
                  <span key={segment.type} className="nav-peek-legend-item tabular">
                    <span className="nav-peek-dot" style={{ background: segment.color }} />
                    {kindLabel(segment.type)} {segment.count}
                  </span>
                ))}
              </div>
            </div>
          )}

          {data.recentFiles.length > 0 && (
            <div className="nav-peek-thumbs">
              {data.recentFiles.map((file) => (
                <div key={file.id} className="nav-peek-thumb">
                  {file.thumbnailUrl ? (
                    <img src={file.thumbnailUrl} alt="" />
                  ) : (
                    <KindBadge kind={file.fileType} size="sm" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {data.kind === "search" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">
              {data.indexedCount}
              <span className="muted" style={{ fontSize: "0.95rem", fontWeight: 500 }}>
                /{data.totalFiles}
              </span>
            </span>
            <span className="muted" style={{ fontSize: "0.72rem" }}>
              indexed and ready ·{" "}
              <strong style={{ color: "var(--ink-primary)", fontWeight: 500 }}>
                {MODE_LABEL[data.mode]}
              </strong>
            </span>
          </div>

          {data.lastQuery ? (
            <div className="nav-peek-well">
              <span className="muted" style={{ fontSize: "0.68rem" }}>Last search</span>
              <span className="truncate" style={{ fontSize: "0.76rem", fontWeight: 500 }}>
                “{data.lastQuery}”
              </span>
              {data.lastHitCount !== null && (
                <span className="muted tabular" style={{ fontSize: "0.68rem" }}>
                  {data.lastHitCount} {data.lastHitCount === 1 ? "match" : "matches"}
                </span>
              )}
            </div>
          ) : (
            data.topTags.length > 0 && (
              <div className="nav-peek-chip-row">
                {data.topTags.map((tag) => (
                  <span key={tag} className="tag-chip" style={{ height: 21, fontSize: "0.67rem" }}>
                    #{tag}
                  </span>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {data.kind === "chat" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.sessionCount}</span>
            <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
              {data.sessionCount === 1 ? "session" : "sessions"} · {data.messageCount} messages
              {data.pinnedCount > 0 ? ` · ${data.pinnedCount} pinned` : ""}
            </span>
          </div>

          {data.latestTitle ? (
            <div className="nav-peek-well">
              <span className="muted" style={{ fontSize: "0.68rem" }}>Latest conversation</span>
              <span className="truncate" style={{ fontSize: "0.76rem", fontWeight: 500 }}>
                {data.latestTitle}
              </span>
              {data.latestSnippet && (
                <span className="muted truncate" style={{ fontSize: "0.68rem" }}>
                  {data.latestSnippet}
                </span>
              )}
            </div>
          ) : (
            <span className="muted" style={{ fontSize: "0.74rem" }}>
              No sessions yet — start asking Shelf.
            </span>
          )}
        </div>
      )}

      {data.kind === "timeline" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.datedCount}</span>
            <span className="muted" style={{ fontSize: "0.72rem" }}>
              dated · latest {data.latestLabel}
            </span>
          </div>

          {data.bars.length > 0 ? (
            <div className="nav-peek-bars" aria-hidden="true">
              {data.bars.map((bar) => (
                <div key={bar.key} className="nav-peek-bar-col">
                  <span
                    className="nav-peek-bar"
                    style={{ height: `${Math.round(bar.ratio * 100)}%` }}
                  />
                  <span className="nav-peek-bar-label tabular">{bar.label.slice(3)}</span>
                </div>
              ))}
            </div>
          ) : (
            <span className="muted" style={{ fontSize: "0.74rem" }}>
              No dated captures yet.
            </span>
          )}
        </div>
      )}

      {data.kind === "links" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.edgeCount}</span>
            <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
              connections across {data.nodeCount} nodes
            </span>
          </div>

          {data.topPair ? (
            <div className="nav-peek-well nav-peek-pair">
              <div className="nav-peek-pair-row">
                <span className="truncate nav-peek-node">{data.topPair.fromName}</span>
                <ArrowRight size={11} className="muted" style={{ flexShrink: 0 }} aria-hidden="true" />
                <span className="truncate nav-peek-node">{data.topPair.toName}</span>
              </div>
              <span className="muted" style={{ fontSize: "0.68rem" }}>
                Strongest link · {data.topPair.label}
              </span>
            </div>
          ) : (
            <span className="muted" style={{ fontSize: "0.74rem" }}>
              No linked clusters yet.
            </span>
          )}
        </div>
      )}

      {data.kind === "curation" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.duplicateGroups}</span>
            <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
              {data.duplicateGroups === 1 ? "duplicate group" : "duplicate groups"}
              {data.reclaimBytes > 0 ? ` · ${formatBytes(data.reclaimBytes)} reclaimable` : ""}
            </span>
          </div>

          <div className="nav-peek-chip-row">
            <span
              className={`signal-pill ${data.activeJobs > 0 ? "signal-pill--review" : "signal-pill--safe"}`}
              style={{ height: 22, fontSize: "0.68rem" }}
            >
              <span className="signal-dot" aria-hidden="true" />
              {data.activeJobs > 0 ? `${data.activeJobs} jobs running` : "Queue idle"}
            </span>
            {data.failedJobs > 0 && (
              <span className="signal-pill signal-pill--risk" style={{ height: 22, fontSize: "0.68rem" }}>
                {data.failedJobs} failed
              </span>
            )}
          </div>

          {data.topInsightTitle && (
            <p className="nav-peek-insight">
              <Sparkles size={11} style={{ flexShrink: 0 }} aria-hidden="true" />
              <span className="truncate">{data.topInsightTitle}</span>
            </p>
          )}
        </div>
      )}

      {data.kind === "trash" && (
        <div className="nav-peek-body">
          <div className="nav-peek-metrics">
            <span className="nav-peek-hero tabular">{data.itemCount}</span>
            <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
              {data.itemCount === 0
                ? "Trash is empty"
                : `${formatBytes(data.totalBytes)}${data.soonestDaysLeft !== null ? ` · ${data.soonestDaysLeft}d left` : ""}`}
            </span>
          </div>

          {data.sampleNames.length > 0 && (
            <div className="nav-peek-well">
              {data.sampleNames.map((name) => (
                <span key={name} className="truncate secondary" style={{ fontSize: "0.73rem" }}>
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {data.kind === "settings" && (
        <div className="nav-peek-body">
          <div className="nav-peek-kv-list">
            <div className="nav-peek-kv">
              <span className="muted">Theme</span>
              <span>{data.themeLabel}</span>
            </div>
            <div className="nav-peek-kv">
              <span className="muted">Engine</span>
              <span>{data.engineLabel}</span>
            </div>
            <div className="nav-peek-kv">
              <span className="muted">Source</span>
              <span>{data.dataSourceLabel}</span>
            </div>
            <div className="nav-peek-kv">
              <span className="muted">Folders</span>
              <span className="tabular">{data.watchingCount}/{data.folderCount} active</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
