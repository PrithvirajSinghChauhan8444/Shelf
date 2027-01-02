import {
  ChevronDown,
  Folder,
  FolderLock,
  FolderOpen,
  FolderPlus,
  PauseCircle,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import {
  ALL_MONITORED_TYPES,
  DEFAULT_FILE_TYPES,
  folderDisplayName,
  normalizeFolderPath,
  PRESET_FOLDER_PATHS,
  PRIVACY_OPTIONS,
  privacyBadgeInfo,
  validateFolderPath,
} from "../../lib/folderMonitoring";
import { formatBytes } from "../../lib/format";
import { SPRING_SMOOTH, SPRING_SNAPPY } from "../../lib/motion";
import type {
  DataSourceMode,
  FileType,
  PrivacyScope,
  WatchedFolder,
} from "../../types";
import { FieldError, FormErrorSummary } from "../ui/FormErrorSummary";
import { ProgressBar } from "../ui/ProgressBar";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Switch } from "../ui/Switch";
import { Tooltip } from "../ui/Tooltip";

export interface NewWatchedFolderInput {
  path: string;
  privacy: PrivacyScope;
  recursive: boolean;
  file_types?: FileType[];
}

interface WatchedFoldersSectionProps {
  folders: WatchedFolder[];
  dataSource: DataSourceMode;
  onAddFolder: (input: NewWatchedFolderInput) => void;
  onUpdateFolder: (folderId: string, patch: Partial<WatchedFolder>) => void;
  onRemoveFolder: (folderId: string) => void;
  onRescanFolder: (folderId: string) => void;
  onRescanAll: () => void;
}

interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: () => Promise<{ name: string }>;
}

const PRIVACY_HINT: Record<PrivacyScope, string> = {
  local: "Metadata, thumbnails, and embeddings stay strictly on your device.",
  cloud_allowed: "Opted in for your configured cloud API when Cloud API mode is active.",
  excluded: "Files remain browsable locally with zero embeddings or AI access.",
};

export function WatchedFoldersSection({
  folders,
  dataSource,
  onAddFolder,
  onUpdateFolder,
  onRemoveFolder,
  onRescanFolder,
  onRescanAll,
}: WatchedFoldersSectionProps) {
  const [adding, setAdding] = useState(false);
  const [draftPath, setDraftPath] = useState("");
  const [draftPrivacy, setDraftPrivacy] = useState<PrivacyScope>("local");
  const [draftRecursive, setDraftRecursive] = useState(true);
  const [pickerNotice, setPickerNotice] = useState<string | null>(null);
  const [pathError, setPathError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [patternDrafts, setPatternDrafts] = useState<Record<string, string>>({});
  const dirInputRef = useRef<HTMLInputElement>(null);

  const watchingCount = folders.filter((folder) => folder.watching).length;
  const pausedCount = folders.length - watchingCount;
  const totalFiles = folders.reduce((sum, folder) => sum + folder.file_count, 0);
  const anyScanning = folders.some((folder) => folder.scanning);

  const existingNormalized = new Set(
    folders.map((folder) => normalizeFolderPath(folder.path).toLowerCase()),
  );
  const availablePresets = PRESET_FOLDER_PATHS.filter(
    (preset) => !existingNormalized.has(preset.toLowerCase()),
  );

  const applyPickedFolderName = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setDraftPath(`~/${clean}`);
    setPathError(null);
    setPickerNotice(
      `Picked “${clean}”. Browsers hide full local paths—confirm or edit the path above before adding.`,
    );
  };

  const handleBrowseSystem = async () => {
    const win = window as DirectoryPickerWindow;
    if (typeof win.showDirectoryPicker === "function") {
      try {
        const handle = await win.showDirectoryPicker();
        applyPickedFolderName(handle.name);
        return;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }
    dirInputRef.current?.click();
  };

  const handleFallbackDirectoryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const firstFile = event.target.files?.[0];
    if (!firstFile) return;
    const relative = (firstFile as File & { webkitRelativePath?: string }).webkitRelativePath ?? "";
    const topFolder = relative.split("/")[0];
    if (topFolder) {
      applyPickedFolderName(topFolder);
    }
    event.target.value = "";
  };

  const resetAddForm = () => {
    setAdding(false);
    setDraftPath("");
    setDraftPrivacy("local");
    setDraftRecursive(true);
    setPathError(null);
    setPickerNotice(null);
  };

  const handleSubmitAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const error = validateFolderPath(draftPath, folders);
    if (error) {
      setPathError(error);
      return;
    }
    onAddFolder({
      path: normalizeFolderPath(draftPath),
      privacy: draftPrivacy,
      recursive: draftRecursive,
    });
    resetAddForm();
  };

  const toggleFileType = (folder: WatchedFolder, kind: FileType) => {
    const current = folder.file_types?.length ? folder.file_types : DEFAULT_FILE_TYPES;
    const has = current.includes(kind);
    if (has && current.length === 1) return;
    const next = has ? current.filter((item) => item !== kind) : [...current, kind];
    onUpdateFolder(folder.id, { file_types: next });
  };

  const handleAddFolderPattern = (folder: WatchedFolder) => {
    const raw = (patternDrafts[folder.id] ?? "").trim();
    if (!raw) return;
    const current = folder.ignore_patterns ?? [];
    if (!current.includes(raw)) {
      onUpdateFolder(folder.id, { ignore_patterns: [...current, raw] });
    }
    setPatternDrafts((prev) => ({ ...prev, [folder.id]: "" }));
  };

  const handleRemoveFolderPattern = (folder: WatchedFolder, pattern: string) => {
    const current = folder.ignore_patterns ?? [];
    onUpdateFolder(folder.id, {
      ignore_patterns: current.filter((item) => item !== pattern),
    });
  };

  return (
    <section className="surface-card" aria-labelledby="watched-folders-heading">
      <div className="section-head">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h2 id="watched-folders-heading">Watched Folders</h2>
            <span className="count-chip">{folders.length}</span>
            <span className="signal-pill signal-pill--safe">
              <span className="signal-dot" aria-hidden="true" />
              {watchingCount} active
            </span>
            {pausedCount > 0 && (
              <span className="signal-pill signal-pill--review">{pausedCount} paused</span>
            )}
          </div>
          <p className="muted" style={{ fontSize: "0.8125rem", marginTop: 2 }}>
            Choose which folders on your system Shelf monitors, set per-folder AI privacy boundaries, filter file types, and exclude noisy paths.
          </p>
        </div>

        <div className="toolbar-cluster">
          <Tooltip
            content={
              folders.length === 0
                ? "Add a watched folder first"
                : anyScanning
                  ? "A scan is already running"
                  : "Rescan every watched folder"
            }
          >
            <span>
              <button
                type="button"
                className="btn btn--sm pressable"
                disabled={folders.length === 0 || anyScanning}
                aria-describedby={folders.length === 0 || anyScanning ? "scan-all-disabled-reason" : undefined}
                onClick={onRescanAll}
              >
                <RefreshCw
                  size={13}
                  aria-hidden="true"
                  className={anyScanning ? "spin-icon" : undefined}
                />
                Scan all
              </button>
            </span>
          </Tooltip>
          <span id="scan-all-disabled-reason" className="sr-only">
            {folders.length === 0 ? "Add a watched folder first." : anyScanning ? "A scan is already running." : ""}
          </span>
          <button
            type="button"
            className="btn btn--sm btn--primary pressable"
            onClick={() => {
              setAdding((prev) => !prev);
              setPathError(null);
            }}
          >
            {adding ? <X size={13} aria-hidden="true" /> : <FolderPlus size={13} aria-hidden="true" />}
            {adding ? "Close" : "Add folder"}
          </button>
        </div>
      </div>

      {dataSource === "live" && (
        <div className="folder-monitor-note" role="status">
          <span className="signal-pill signal-pill--review">Live API scaffold</span>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            Folder additions and watcher settings are saved locally in this browser until the Go watched-folders API endpoints are added. Manual rescans call <code className="mono">/api/v1/reprocess</code>.
          </span>
        </div>
      )}

      {/* Hidden fallback directory picker for browsers without showDirectoryPicker */}
      <input
        ref={dirInputRef}
        type="file"
        multiple
        style={{ display: "none" }}
        onChange={handleFallbackDirectoryChange}
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
      />

      {/* Inline Add Folder Composer */}
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            key="add-folder-form"
            className="folder-add-panel"
            onSubmit={handleSubmitAdd}
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
            transition={SPRING_SMOOTH}
            style={{ overflow: "hidden" }}
          >
            <div className="folder-add-inner">
              <div className="folder-add-row">
                <label className="folder-path-field" htmlFor="new-watched-folder-path">
                  <span className="label-sm">System folder path</span>
                  <div className="folder-path-input-row">
                    <input
                      id="new-watched-folder-path"
                      type="text"
                      className="mono"
                      autoFocus
                      value={draftPath}
                      onChange={(event) => {
                        setDraftPath(event.target.value);
                        if (pathError) setPathError(null);
                      }}
                      placeholder="~/Pictures or /media/archive"
                      aria-invalid={Boolean(pathError)}
                      aria-describedby={pathError ? "new-watched-folder-path-error new-watched-folder-path-help" : "new-watched-folder-path-help"}
                    />
                    <button
                      type="button"
                      className="btn btn--sm pressable"
                      onClick={() => void handleBrowseSystem()}
                    >
                      <FolderOpen size={13} aria-hidden="true" />
                      Browse…
                    </button>
                  </div>
                </label>
              </div>

              {pickerNotice && (
                <p className="muted" style={{ fontSize: "0.75rem" }}>
                  {pickerNotice}
                </p>
              )}

              <p id="new-watched-folder-path-help" className="field-helper">
                Use a full local path (/, ~/, or drive letter). Shelf reads only this folder; files stay on your device unless you opt into cloud AI.
              </p>

              {pathError && (
                <>
                  <FormErrorSummary
                    title="Folder path needs attention"
                    errors={[{ fieldId: "new-watched-folder-path", label: "Folder path", message: pathError }]}
                  />
                  <FieldError id="new-watched-folder-path-error" message={pathError} />
                </>
              )}

              {availablePresets.length > 0 && (
                <div className="folder-preset-row">
                  <span className="label-sm">Quick add:</span>
                  {availablePresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="pattern-chip pattern-chip--preset pressable"
                      onClick={() => {
                        setDraftPath(preset);
                        setPathError(null);
                        setPickerNotice(null);
                      }}
                    >
                      <Plus size={11} aria-hidden="true" />
                      <span className="mono">{preset}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="folder-add-options">
                <div className="folder-option-block">
                  <span className="label-sm">Initial AI privacy</span>
                  <SegmentedControl
                    id="add-folder-privacy"
                    ariaLabel="Initial AI privacy boundary"
                    value={draftPrivacy}
                    onChange={setDraftPrivacy}
                    options={PRIVACY_OPTIONS}
                  />
                </div>

                <div className="folder-option-block folder-option-block--inline">
                  <div>
                    <span className="label-sm" style={{ display: "block", color: "var(--ink-primary)" }}>
                      Include subfolders
                    </span>
                    <span className="muted" style={{ fontSize: "0.72rem" }}>
                      Watch nested directories recursively
                    </span>
                  </div>
                  <Switch
                    checked={draftRecursive}
                    onChange={setDraftRecursive}
                    ariaLabel="Include subfolders when monitoring"
                  />
                </div>
              </div>

              <div className="folder-add-footer">
                <span className="muted" style={{ fontSize: "0.74rem" }}>
                  {PRIVACY_HINT[draftPrivacy]}
                </span>
                <div className="toolbar-cluster">
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost pressable"
                    onClick={resetAddForm}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn--sm btn--primary pressable">
                    <FolderPlus size={13} aria-hidden="true" />
                    Monitor {draftPath.trim() ? folderDisplayName(draftPath) : "folder"}
                  </button>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Folder List */}
      {folders.length === 0 ? (
        <div className="empty-card" style={{ padding: "30px 20px" }}>
          <FolderOpen size={22} style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
          <h3>No folders monitored yet</h3>
          <p>
            Add a folder from your system so Shelf can index local files, generate thumbnails, and watch for changes.
          </p>
          <button
            type="button"
            className="btn btn--sm btn--primary pressable"
            onClick={() => setAdding(true)}
          >
            <FolderPlus size={13} aria-hidden="true" />
            Add your first folder
          </button>
        </div>
      ) : (
        <div className="folder-monitor-list">
          <AnimatePresence initial={false}>
            {folders.map((folder) => {
              const isExpanded = expandedId === folder.id;
              const privacyInfo = privacyBadgeInfo(folder.privacy);
              const enabledTypes = folder.file_types?.length ? folder.file_types : DEFAULT_FILE_TYPES;
              const ignoreList = folder.ignore_patterns ?? [];
              const patternDraft = patternDrafts[folder.id] ?? "";
              const FolderIcon =
                folder.privacy === "excluded"
                  ? FolderLock
                  : folder.watching
                    ? Folder
                    : PauseCircle;

              return (
                <motion.div
                  key={folder.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={SPRING_SNAPPY}
                  className={`folder-monitor-item${!folder.watching ? " folder-monitor-item--paused" : ""}${isExpanded ? " folder-monitor-item--expanded" : ""}`}
                >
                  <div className="folder-monitor-row">
                    <button
                      type="button"
                      className="folder-monitor-main"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId((prev) => (prev === folder.id ? null : folder.id))}
                    >
                      <span className="folder-monitor-icon" aria-hidden="true">
                        <FolderIcon size={16} />
                      </span>
                      <div className="folder-monitor-identity">
                        <div className="folder-monitor-title-line">
                          <span className="folder-monitor-name">{folder.name}</span>
                          <span className={folder.watching ? privacyInfo.tone : "signal-pill signal-pill--review"}>
                            {folder.scanning ? "Scanning…" : folder.watching ? privacyInfo.label : "Paused"}
                          </span>
                          {folder.recursive === false && (
                            <span className="ext-chip">Top-level</span>
                          )}
                        </div>
                        <span className="mono muted truncate folder-monitor-path">
                          {folder.path}
                        </span>
                      </div>
                      <div className="folder-monitor-stats tabular muted">
                        <span>{folder.file_count} files</span>
                        <span>·</span>
                        <span>{formatBytes(folder.size_bytes)}</span>
                        <span className="folder-monitor-scan">· {folder.last_scan}</span>
                      </div>
                    </button>

                    <div className="folder-monitor-actions">
                      <Tooltip content={folder.scanning ? "Scanning…" : "Rescan folder now"}>
                        <button
                          type="button"
                          className="btn btn--icon-sm btn--ghost pressable"
                          aria-label={`Rescan ${folder.path}`}
                          disabled={folder.scanning}
                          onClick={() => onRescanFolder(folder.id)}
                        >
                          <RefreshCw
                            size={14}
                            aria-hidden="true"
                            className={folder.scanning ? "spin-icon" : undefined}
                          />
                        </button>
                      </Tooltip>

                      <Tooltip content={folder.watching ? "Pause watching" : "Resume watching"}>
                        <span>
                          <Switch
                            checked={folder.watching}
                            onChange={(next) => onUpdateFolder(folder.id, { watching: next })}
                            ariaLabel={`Monitor ${folder.path}`}
                          />
                        </span>
                      </Tooltip>

                      <button
                        type="button"
                        className="btn btn--icon-sm btn--ghost pressable"
                        aria-label={isExpanded ? `Hide options for ${folder.name}` : `Configure ${folder.name}`}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId((prev) => (prev === folder.id ? null : folder.id))}
                      >
                        <ChevronDown
                          size={15}
                          className={`dropdown-chevron${isExpanded ? " dropdown-chevron--open" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {folder.scanning && (
                    <div className="folder-scan-progress">
                      <ProgressBar
                        value={typeof folder.scan_progress === "number" ? folder.scan_progress : undefined}
                        label={`Scanning ${folder.name}`}
                        tone="accent"
                        compact
                        showValue={typeof folder.scan_progress === "number"}
                      />
                    </div>
                  )}

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        key={`${folder.id}-config`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={SPRING_SMOOTH}
                        style={{ overflow: "hidden" }}
                      >
                        <div className="folder-config-panel">
                          {/* Privacy Boundary */}
                          <div className="folder-config-row">
                            <div style={{ minWidth: 0 }}>
                              <h3>AI privacy boundary</h3>
                              <p className="muted" style={{ fontSize: "0.76rem" }}>
                                {PRIVACY_HINT[folder.privacy]}
                              </p>
                            </div>
                            <SegmentedControl
                              id={`folder-privacy-${folder.id}`}
                              ariaLabel={`AI privacy boundary for ${folder.path}`}
                              value={folder.privacy}
                              onChange={(privacy) => onUpdateFolder(folder.id, { privacy })}
                              options={PRIVACY_OPTIONS}
                            />
                          </div>

                          {/* Recursive toggle */}
                          <div className="folder-config-row">
                            <div>
                              <h3>Include subfolders</h3>
                              <p className="muted" style={{ fontSize: "0.76rem" }}>
                                Automatically pick up nested folders created inside this root.
                              </p>
                            </div>
                            <Switch
                              checked={folder.recursive !== false}
                              onChange={(recursive) => onUpdateFolder(folder.id, { recursive })}
                              ariaLabel={`Include subfolders in ${folder.path}`}
                            />
                          </div>

                          <details className="advanced-disclosure">
                            <summary>Advanced filters & overrides</summary>
                            <div className="advanced-disclosure-body">
                          {/* Monitored file types */}
                          <div className="folder-config-row folder-config-row--stack">
                            <div>
                              <h3>Monitored file types</h3>
                              <p className="muted" style={{ fontSize: "0.76rem" }}>
                                Choose which media and document types Shelf indexes inside this folder.
                              </p>
                            </div>
                            <div className="type-filter-row" role="group" aria-label={`File types for ${folder.path}`}>
                              {ALL_MONITORED_TYPES.map((item) => {
                                const active = enabledTypes.includes(item.value);
                                return (
                                  <button
                                    key={item.value}
                                    type="button"
                                    aria-pressed={active}
                                    className={`type-filter-pill pressable${active ? " type-filter-pill--active" : ""}`}
                                    onClick={() => toggleFileType(folder, item.value)}
                                  >
                                    {item.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Per-folder ignore patterns */}
                          <div className="folder-config-row folder-config-row--stack">
                            <div>
                              <h3>Excluded patterns</h3>
                              <p className="muted" style={{ fontSize: "0.76rem" }}>
                                Skip temporary or generated files matching these glob patterns inside this root.
                              </p>
                            </div>
                            <div className="pattern-editor">
                              <div className="pattern-chip-list">
                                {ignoreList.length === 0 ? (
                                  <span className="muted" style={{ fontSize: "0.75rem" }}>
                                    Using global ignore rules only.
                                  </span>
                                ) : (
                                  ignoreList.map((pattern) => (
                                    <span key={pattern} className="pattern-chip">
                                      <span className="mono">{pattern}</span>
                                      <button
                                        type="button"
                                        className="pattern-chip-remove"
                                        aria-label={`Remove pattern ${pattern}`}
                                        onClick={() => handleRemoveFolderPattern(folder, pattern)}
                                      >
                                        <X size={11} aria-hidden="true" />
                                      </button>
                                    </span>
                                  ))
                                )}
                              </div>
                              <div className="pattern-input-row">
                                <input
                                  type="text"
                                  className="mono"
                                  value={patternDraft}
                                  onChange={(event) =>
                                    setPatternDrafts((prev) => ({
                                      ...prev,
                                      [folder.id]: event.target.value,
                                    }))
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      handleAddFolderPattern(folder);
                                    }
                                  }}
                                  placeholder="e.g. *.raw or Exports/*"
                                  aria-label={`Add ignore pattern for ${folder.path}`}
                                />
                                <button
                                  type="button"
                                  className="btn btn--sm pressable"
                                  onClick={() => handleAddFolderPattern(folder)}
                                >
                                  <Plus size={13} aria-hidden="true" />
                                  Add
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Subfolder privacy overrides */}
                          {folder.children && folder.children.length > 0 && (
                            <div className="folder-config-row folder-config-row--stack">
                              <div>
                                <h3>Subfolder privacy overrides</h3>
                                <p className="muted" style={{ fontSize: "0.76rem" }}>
                                  Fine-tune AI access for nested folders without leaving this root.
                                </p>
                              </div>
                              <div className="subfolder-override-list">
                                {folder.children.map((child) => (
                                  <div key={child.id} className="subfolder-override-row">
                                    <div style={{ minWidth: 0 }}>
                                      <p className="mono truncate" style={{ fontWeight: 500, fontSize: "0.76rem" }}>
                                        {child.path}
                                      </p>
                                      <p className="muted tabular" style={{ fontSize: "0.71rem" }}>
                                        {child.file_count} files · {formatBytes(child.size_bytes)} · {child.last_scan}
                                      </p>
                                    </div>
                                    <SegmentedControl
                                      id={`child-privacy-${child.id}`}
                                      ariaLabel={`AI privacy for ${child.path}`}
                                      value={child.privacy}
                                      onChange={(privacy) => onUpdateFolder(child.id, { privacy })}
                                      options={PRIVACY_OPTIONS}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                            </div>
                          </details>

                          {/* Footer danger action */}
                          <div className="folder-config-footer">
                            <span className="muted tabular" style={{ fontSize: "0.74rem" }}>
                              {folder.source === "user" ? "Added manually" : "Workspace root"} · Last scanned {folder.last_scan}
                            </span>
                            <button
                              type="button"
                              className="btn btn--sm btn--danger pressable"
                              onClick={() => {
                                if (expandedId === folder.id) setExpandedId(null);
                                onRemoveFolder(folder.id);
                              }}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                              Stop monitoring
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {folders.length > 0 && (
        <div className="folder-monitor-summary muted tabular">
          <span>
            {totalFiles} indexed files across {folders.length} root{folders.length === 1 ? "" : "s"}
          </span>
          <span>Removing a folder stops monitoring only — files on disk are never deleted.</span>
        </div>
      )}
    </section>
  );
}
