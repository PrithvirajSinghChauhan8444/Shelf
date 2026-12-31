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
import type { DataSourceMode, NavRoute, ThemePreference } from "../../types";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ThemeToggle } from "../ui/ThemeToggle";
import type {
  CurationPreview,
  SearchPreview,
  SettingsPreview,
  TrashPreview,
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

interface ManageSubmenuProps {
  route: NavRoute;
  curation: CurationPreview;
  trash: TrashPreview;
  onNavigate: (route: NavRoute) => void;
}

export function ManageSubmenu({
  route,
  curation,
  trash,
  onNavigate,
}: ManageSubmenuProps) {
  return (
    <div className="dock-sub-body">
      <div className="dock-sub-head">
        <span className="dock-sub-title">Manage</span>
        <span className="count-chip">{curation.duplicateGroups + trash.itemCount}</span>
      </div>

      <button
        type="button"
        className={`dock-sub-tile pressable${route === "curation" ? " dock-sub-tile--active" : ""}`}
        onClick={() => onNavigate("curation")}
      >
        <div className="dock-sub-tile-top">
          <span className="dock-sub-tile-name">
            <Layers size={15} aria-hidden="true" />
            Curation
          </span>
          <span className="count-chip">{curation.duplicateGroups}</span>
        </div>
        <div className="muted tabular" style={{ fontSize: "0.72rem" }}>
          {curation.duplicateGroups} duplicate groups · {formatBytes(curation.reclaimBytes)} reclaimable
        </div>
        {(curation.activeJobs > 0 || curation.failedJobs > 0) && (
          <div className="nav-peek-chip-row">
            {curation.activeJobs > 0 && (
              <span className="signal-pill signal-pill--review">
                {curation.activeJobs} running
              </span>
            )}
            {curation.failedJobs > 0 && (
              <span className="signal-pill signal-pill--risk">
                {curation.failedJobs} failed
              </span>
            )}
          </div>
        )}
        {curation.topInsightTitle && (
          <div className="nav-peek-insight truncate">
            <Sparkles size={11} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span className="truncate">{curation.topInsightTitle}</span>
          </div>
        )}
      </button>

      <button
        type="button"
        className={`dock-sub-tile pressable${route === "trash" ? " dock-sub-tile--active" : ""}`}
        onClick={() => onNavigate("trash")}
      >
        <div className="dock-sub-tile-top">
          <span className="dock-sub-tile-name">
            <Trash2 size={15} aria-hidden="true" />
            Trash
          </span>
          <span className="count-chip">{trash.itemCount}</span>
        </div>
        <div className="muted tabular" style={{ fontSize: "0.72rem" }}>
          {trash.itemCount === 0
            ? "Trash is empty"
            : `${formatBytes(trash.totalBytes)} recoverable${trash.soonestDaysLeft !== null ? ` · ${trash.soonestDaysLeft}d left` : ""}`}
        </div>
      </button>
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
