import {
  Check,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  ListChecks,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { readBooleanPreference, writeBooleanPreference } from "../../lib/preferences";
import type { WatchedFolder } from "../../types";
import { ProgressBar } from "../ui/ProgressBar";

export interface SetupProgress {
  configured: boolean;
  scanned: boolean;
  searched: boolean;
  themeChosen: boolean;
}

interface OnboardingChecklistProps {
  folders: WatchedFolder[];
  progress: SetupProgress;
  onAddFolder: () => void;
  onRescanAll: () => void;
  onTrySearch: () => void;
  onOpenAppearance: () => void;
  onOpenWizard: () => void;
}

const COLLAPSE_KEY = "shelf_onboarding_checklist_collapsed_v1";

export function OnboardingChecklist({
  folders,
  progress,
  onAddFolder,
  onRescanAll,
  onTrySearch,
  onOpenAppearance,
  onOpenWizard,
}: OnboardingChecklistProps) {
  const [collapsed, setCollapsed] = useState(() => readBooleanPreference(COLLAPSE_KEY, false));

  const hasFolder = folders.length > 0;
  const hasScanned = folders.some(
    (folder) => folder.last_scan && !["Pending scan", "Never", "—"].includes(folder.last_scan),
  );

  const tasks = useMemo(
    () => [
      {
        id: "folder",
        label: "Add a watched folder",
        description: "Pick a local folder Shelf should monitor for photos, video, audio, and documents.",
        done: hasFolder,
        actionLabel: "Add folder",
        onAction: onAddFolder,
        icon: <FolderPlus size={14} aria-hidden="true" />,
      },
      {
        id: "privacy",
        label: "Set privacy & scan scope",
        description: "Choose local-only, cloud opt-in, or excluded boundaries and which file types to index.",
        done: progress.configured || folders.some((folder) => folder.source === "user"),
        actionLabel: "Review settings",
        onAction: onAddFolder,
        icon: <ShieldCheck size={14} aria-hidden="true" />,
      },
      {
        id: "scan",
        label: "Run your first scan",
        description: "Hash files with BLAKE3 and generate thumbnails and metadata locally.",
        done: progress.scanned || hasScanned,
        actionLabel: "Scan all",
        onAction: onRescanAll,
        icon: <RefreshCw size={14} aria-hidden="true" />,
      },
      {
        id: "search",
        label: "Try a search or ask Shelf",
        description: "Search filenames, content, and metadata or ask a question in Chat.",
        done: progress.searched,
        actionLabel: "Open Search",
        onAction: onTrySearch,
        icon: <Search size={14} aria-hidden="true" />,
      },
      {
        id: "theme",
        label: "Choose your appearance",
        description: "Pick obsidian dark, daylight glass light, or follow your system.",
        done: progress.themeChosen,
        actionLabel: "Appearance",
        onAction: onOpenAppearance,
        icon: <Palette size={14} aria-hidden="true" />,
      },
    ],
    [
      hasFolder,
      hasScanned,
      onAddFolder,
      onOpenAppearance,
      onRescanAll,
      onTrySearch,
      progress.configured,
      progress.scanned,
      progress.searched,
      progress.themeChosen,
      folders,
    ],
  );

  const completed = tasks.filter((task) => task.done).length;
  const pct = Math.round((completed / tasks.length) * 100);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    writeBooleanPreference(COLLAPSE_KEY, next);
  };

  if (collapsed) {
    return (
      <div className="setup-checklist setup-checklist--collapsed">
        <div className="setup-checklist-collapsed-row">
          <span className="setup-checklist-title">
            <ListChecks size={15} aria-hidden="true" />
            <span>
              {completed === tasks.length ? "Setup complete" : `Finish setting up Shelf · ${completed}/${tasks.length}`}
            </span>
          </span>
          <button
            type="button"
            className="btn btn--sm pressable"
            aria-expanded={false}
            onClick={() => toggleCollapsed(false)}
          >
            <ChevronDown size={13} aria-hidden="true" />
            Resume checklist
          </button>
        </div>
        <ProgressBar value={pct} ariaLabel="Setup progress" compact tone={pct === 100 ? "safe" : "accent"} />
      </div>
    );
  }

  return (
    <section className="surface-card setup-checklist" aria-labelledby="setup-checklist-heading">
      <div className="section-head">
        <div style={{ minWidth: 0 }}>
          <div className="setup-checklist-title">
            <ListChecks size={16} aria-hidden="true" />
            <h2 id="setup-checklist-heading">
              {completed === tasks.length ? "Setup complete" : "Finish setting up Shelf"}
            </h2>
            <span className="count-chip tabular">
              {completed}/{tasks.length}
            </span>
          </div>
          <p className="muted" style={{ fontSize: "0.8125rem", marginTop: 2 }}>
            Resumable setup steps. Completed tasks stay checked even if you close Settings.
          </p>
        </div>
        <div className="toolbar-cluster">
          <button type="button" className="btn btn--sm pressable" onClick={onOpenWizard}>
            <Wand2 size={13} aria-hidden="true" />
            Setup wizard
          </button>
          <button
            type="button"
            className="btn btn--sm btn--ghost pressable"
            aria-expanded={true}
            onClick={() => toggleCollapsed(true)}
          >
            <ChevronUp size={13} aria-hidden="true" />
            Hide
          </button>
        </div>
      </div>

      <ProgressBar
        value={pct}
        ariaLabel="Setup progress"
        tone={pct === 100 ? "safe" : "accent"}
        showValue
      />

      <ol className="setup-task-list">
        {tasks.map((task) => (
          <li key={task.id} className={`setup-task${task.done ? " setup-task--done" : ""}`}>
            <span className="setup-task-check" aria-hidden="true">
              {task.done ? <Check size={13} strokeWidth={2.6} /> : task.icon}
            </span>
            <div className="setup-task-copy">
              <span className="setup-task-label">
                {task.label}
                {task.done && <span className="sr-only"> (completed)</span>}
              </span>
              <span className="muted setup-task-desc">{task.description}</span>
            </div>
            {!task.done && (
              <button type="button" className="btn btn--sm pressable" onClick={task.onAction}>
                {task.actionLabel}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
