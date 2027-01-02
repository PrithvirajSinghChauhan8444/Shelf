import {
  ArrowUpRight,
  Command,
  Layers,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatBytes } from "../../lib/format";
import type { DataSourceMode, ThemePreference } from "../../types";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ThemeToggle } from "../ui/ThemeToggle";
import type {
  ManagePreview,
  SearchPreview,
  SettingsPreview,
} from "./navPreviewData";

interface SearchSubmenuProps {
  data: SearchPreview;
  isActive: boolean;
  onOpenSearch: () => void;
  onOpenCommand: () => void;
}

export function SearchSubmenu({
  data,
  isActive,
  onOpenSearch,
  onOpenCommand,
}: SearchSubmenuProps) {
  const ratio = data.totalFiles > 0 ? Math.round((data.indexedCount / data.totalFiles) * 100) : 0;

  return (
    <div className="dock-sub-body">
      <div className="dock-sub-head">
        <span className="dock-sub-title">Search</span>
        <span className="count-chip">{data.mode}</span>
      </div>

      <div className="dock-sub-card">
        <div className="dock-sub-row-between">
          <span className="muted" style={{ fontSize: "0.72rem" }}>Indexed coverage</span>
          <span className="tabular" style={{ fontSize: "0.75rem", fontWeight: 600 }}>
            {ratio}%
          </span>
        </div>
        <div className="rail-progress-track">
          <div className="rail-progress-fill" style={{ width: `${ratio}%` }} />
        </div>
        <span className="muted tabular" style={{ fontSize: "0.7rem" }}>
          {data.indexedCount} / {data.totalFiles} files ready for {data.mode} search
        </span>
      </div>

      {data.lastQuery ? (
        <div className="dock-sub-card">
          <span className="label-sm">Last query</span>
          <span className="truncate" style={{ fontSize: "0.8rem", fontWeight: 500 }}>
            “{data.lastQuery}”
            {data.lastHitCount !== null && (
              <span className="muted tabular" style={{ fontWeight: 400 }}>
                {" "}· {data.lastHitCount} hits
              </span>
            )}
          </span>
        </div>
      ) : data.topTags.length > 0 ? (
        <div className="dock-sub-card">
          <span className="label-sm">Top tags</span>
          <div className="nav-peek-chip-row">
            {data.topTags.slice(0, 5).map((tag) => (
              <span key={tag} className="ext-chip">#{tag}</span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="dock-sub-actions">
        <button
          type="button"
          className="dock-sub-action-btn pressable"
          onClick={onOpenCommand}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Command size={14} aria-hidden="true" />
            Quick jump
          </span>
          <kbd className="kbd">⌘K</kbd>
        </button>

        {!isActive && (
          <button
            type="button"
            className="dock-sub-action-btn dock-sub-action-btn--primary pressable"
            onClick={onOpenSearch}
          >
            <span>Open Search</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

interface ManageWidgetProps {
  isActive: boolean;
  preview: ManagePreview;
  onOpenManage: () => void;
}

/**
 * Glanceable dock widget for Manage. Curation and Trash stay visually separate,
 * and navigation always opens the single unified Manage page.
 */
export function ManageWidget({ isActive, preview, onOpenManage }: ManageWidgetProps) {
  const totalAttention = preview.reviewGroups + preview.trashCount;

  return (
    <div className="dock-sub-body">
      <div className="dock-sub-head">
        <span className="dock-sub-title">Manage</span>
        <span className="count-chip">{totalAttention}</span>
      </div>

      <div className="dock-manage-section">
        <div className="dock-sub-row-between">
          <span className="dock-sub-tile-name">
            <Layers size={14} aria-hidden="true" />
            Curation
          </span>
          <span className="count-chip">{preview.reviewGroups}</span>
        </div>
        <div className="muted tabular" style={{ fontSize: "0.72rem" }}>
          {preview.reviewGroups} review {preview.reviewGroups === 1 ? "group" : "groups"} ·{" "}
          {formatBytes(preview.reclaimBytes)} reclaimable
        </div>
        {(preview.activeJobs > 0 || preview.failedJobs > 0) && (
          <div className="nav-peek-chip-row">
            {preview.activeJobs > 0 && (
              <span className="signal-pill signal-pill--review">
                {preview.activeJobs} active
              </span>
            )}
            {preview.failedJobs > 0 && (
              <span className="signal-pill signal-pill--risk">
                {preview.failedJobs} failed
              </span>
            )}
          </div>
        )}
        {preview.topInsightTitle && (
          <div className="nav-peek-insight truncate">
            <Sparkles size={11} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span className="truncate">{preview.topInsightTitle}</span>
          </div>
        )}
      </div>

      <div className="dock-manage-section dock-manage-section--trash">
        <div className="dock-sub-row-between">
          <span className="dock-sub-tile-name">
            <Trash2 size={14} style={{ color: "var(--risk)" }} aria-hidden="true" />
            Trash
          </span>
          <span className="count-chip">{preview.trashCount}</span>
        </div>
        <div className="muted tabular" style={{ fontSize: "0.72rem" }}>
          {preview.trashCount === 0
            ? "Trash is empty"
            : `${formatBytes(preview.trashBytes)} recoverable${preview.trashSoonestDaysLeft !== null ? ` · ${preview.trashSoonestDaysLeft}d left` : ""}`}
        </div>
      </div>

      {!isActive && (
        <button
          type="button"
          className="dock-sub-action-btn dock-sub-action-btn--primary pressable"
          onClick={onOpenManage}
        >
          <span>Open Manage</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface SettingsSubmenuProps {
  isActive: boolean;
  indexedPct: number;
  indexedCount: number;
  totalCount: number;
  dotColor: string;
  connectionDetail?: string;
  themePref: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
  dataSource: DataSourceMode;
  onDataSourceChange: (mode: DataSourceMode) => void;
  summary: SettingsPreview;
  onOpenSettings: () => void;
}

export function SettingsSubmenu({
  isActive,
  indexedPct,
  indexedCount,
  totalCount,
  dotColor,
  connectionDetail,
  themePref,
  onThemeChange,
  dataSource,
  onDataSourceChange,
  summary,
  onOpenSettings,
}: SettingsSubmenuProps) {
  return (
    <div className="dock-sub-body">
      <div className="dock-sub-head">
        <span className="dock-sub-title" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ShieldCheck size={14} style={{ color: dotColor }} aria-hidden="true" />
          Settings
        </span>
        <span className="count-chip tabular">{indexedPct}%</span>
      </div>

      <div className="dock-sub-card">
        <div className="dock-sub-row-between">
          <span className="muted" style={{ fontSize: "0.72rem" }}>Local Index</span>
          <span className="tabular" style={{ fontSize: "0.72rem", fontWeight: 600 }}>
            {indexedCount} / {totalCount}
          </span>
        </div>
        <div className="rail-progress-track">
          <div className="rail-progress-fill" style={{ width: `${indexedPct}%` }} />
        </div>
        {connectionDetail && (
          <span className="muted" style={{ fontSize: "0.69rem", lineHeight: 1.35 }}>
            {connectionDetail}
          </span>
        )}
      </div>

      <div className="dock-sub-field">
        <span className="label-sm">Theme</span>
        <ThemeToggle
          id="dock-submenu-theme"
          value={themePref}
          onChange={onThemeChange}
          fullWidth
          highlightMode="inline"
        />
      </div>

      <div className="dock-sub-field">
        <span className="label-sm">Data source</span>
        <SegmentedControl
          id="dock-submenu-source"
          ariaLabel="Data source mode"
          value={dataSource}
          onChange={onDataSourceChange}
          fullWidth
          highlightMode="inline"
          options={[
            { value: "live", label: "Live API" },
            { value: "preview", label: "Preview" },
          ]}
        />
      </div>

      {!isActive && (
        <button
          type="button"
          className="dock-sub-action-btn dock-sub-action-btn--primary pressable"
          onClick={onOpenSettings}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Settings size={14} aria-hidden="true" />
            All Settings ({summary.engineLabel})
          </span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
