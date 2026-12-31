import {
  Check,
  Download,
  FolderOpen,
  Heart,
  LayoutGrid,
  List,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { fileName, formatBytes, formatShortDate } from "../../lib/format";
import { glassPanelVariants, SPRING_SMOOTH } from "../../lib/motion";
import type { FileSummary, FileType, WatchedFolder } from "../../types";
import { type CSSProperties } from "react";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { Dropdown } from "../ui/Dropdown";
import { FileHoverCard, useFileHoverCard } from "../ui/FileHoverCard";
import { KindBadge, kindLabel } from "../ui/KindBadge";
import { PendingDeleteOverlay } from "../ui/PendingDeleteOverlay";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Tooltip } from "../ui/Tooltip";

type TypeFilter = "all" | FileType | "favorites";
type SortKey = "recent" | "name" | "size";

interface LibraryViewProps {
  files: FileSummary[];
  folders: WatchedFolder[];
  loading: boolean;
  error: string | null;
  selectedId: number | null;
  selectedFolder: string | null;
  selectedTag: string | null;
  onSelectFolder: (path: string | null) => void;
  onSelectTag: (tag: string | null) => void;
  onSelectFile: (fileId: number) => void;
  onOpenPreview: (fileId: number) => void;
  onToggleFavorite: (fileId: number) => void;
  onTrashFile: (fileId: number) => void;
  onUndoFileDelete: (fileId: number) => void;
  onTrashFolder: (folderId: string) => void;
  onUndoFolderDelete: (folderId: string) => void;
  pendingFileDeletes: Record<number, PendingDeleteEntry>;
  pendingFolderDeletes: Record<string, PendingDeleteEntry>;
  onBatchTrash: (ids: number[]) => void;
  onBatchFavorite: (ids: number[]) => void;
  onBatchCurate: (ids: number[]) => void;
  onSwitchToPreview: () => void;
  isLiveEmpty: boolean;
  isTransitioning?: boolean;
}

export function LibraryView({
  files,
  folders,
  loading,
  error,
  selectedId,
  selectedFolder,
  selectedTag,
  onSelectFolder,
  onSelectTag,
  onSelectFile,
  onOpenPreview,
  onToggleFavorite,
  onTrashFile,
  onUndoFileDelete,
  onTrashFolder,
  onUndoFolderDelete,
  pendingFileDeletes,
  pendingFolderDeletes,
  onBatchTrash,
  onBatchFavorite,
  onBatchCurate,
  onSwitchToPreview,
  isLiveEmpty,
  isTransitioning = false,
}: LibraryViewProps) {
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("recent");
  const [filterQuery, setFilterQuery] = useState("");
  const [checkedIds, setCheckedIds] = useState<number[]>([]);
  const { hover, showHover, hideHover } = useFileHoverCard(280);

  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = {
      all: files.length,
      image: 0,
      video: 0,
      document: 0,
      audio: 0,
      other: 0,
      favorites: 0,
    };
    for (const file of files) {
      counts[file.file_type] += 1;
      if (file.favorite) counts.favorites += 1;
    }
    return counts;
  }, [files]);

  const filtered = useMemo(() => {
    const needle = filterQuery.trim().toLowerCase();
    const rows = files.filter((file) => {
      if (selectedFolder && !file.path.startsWith(selectedFolder)) return false;
      if (selectedTag && !(file.tags ?? []).includes(selectedTag)) return false;
      if (typeFilter === "favorites" && !file.favorite) return false;
      if (typeFilter !== "all" && typeFilter !== "favorites" && file.file_type !== typeFilter) {
        return false;
      }
      if (needle) {
        const hay = `${file.path} ${(file.tags ?? []).join(" ")} ${file.snippet ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    return [...rows].sort((a, b) => {
      if (sortBy === "name") return fileName(a.path).localeCompare(fileName(b.path));
      if (sortBy === "size") return b.size_bytes - a.size_bytes;
      return (b.captured_at ?? "").localeCompare(a.captured_at ?? "");
    });
  }, [files, filterQuery, selectedFolder, selectedTag, sortBy, typeFilter]);

  const toggleChecked = (id: number) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  if (loading) {
    return (
      <div className="empty-card">
        <p className="muted">Loading your local library…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-card">
        <span className="signal-pill signal-pill--risk">Connection issue</span>
        <h2>Unable to reach orchestration API</h2>
        <p>{error}</p>
        <button type="button" className="btn btn--primary pressable" onClick={onSwitchToPreview}>
          Explore preview library
        </button>
      </div>
    );
  }

  if (isLiveEmpty) {
    return (
      <div className="empty-card">
        <KindBadge kind="image" size="lg" />
        <h2>No indexed files yet</h2>
        <p>
          The Go orchestration scaffold is connected and returning an empty library. Once the Rust
          watcher and SQLite layer populate watched folders, your files will appear here automatically.
        </p>
        <button type="button" className="btn btn--primary pressable" onClick={onSwitchToPreview}>
          Explore interactive preview data
        </button>
      </div>
    );
  }

  const peekingFolders = folders.slice(0, 4);

  const previewThumbsFor = (folderPath: string) =>
    files
      .filter((file) => file.path.startsWith(folderPath) && file.thumbnail_url)
      .slice(0, 3);

  return (
    <div className="view-stack">
      {/* Active context header */}
      <div className="section-head">
        <div className="section-title-group">
          <h1>{selectedTag ? `#${selectedTag}` : selectedFolder ? fileName(selectedFolder) : "All Files"}</h1>
          <span className="count-chip">{filtered.length}</span>
          {(selectedFolder || selectedTag) && (
            <button
              type="button"
              className="btn btn--sm btn--ghost pressable"
              onClick={() => {
                onSelectFolder(null);
                onSelectTag(null);
              }}
            >
              <X size={13} aria-hidden="true" />
              Clear filter
            </button>
          )}
        </div>

        <div className="toolbar-cluster">
          <input
            type="search"
            className="input"
            value={filterQuery}
            onChange={(event) => setFilterQuery(event.target.value)}
            placeholder="Filter current view…"
            aria-label="Filter current view"
            style={{ width: 200, height: 32, borderRadius: "var(--r-pill)" }}
          />

          <Dropdown
            pill
            prefix="Sort"
            ariaLabel="Sort files"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: "recent", label: "Recent" },
              { value: "name", label: "Name" },
              { value: "size", label: "Size" },
            ]}
          />

          <SegmentedControl
            id="library-layout-mode"
            ariaLabel="Library layout"
            value={layout}
            onChange={setLayout}
            options={[
              { value: "grid", label: "Grid", icon: <LayoutGrid size={13} aria-hidden="true" /> },
              { value: "list", label: "List", icon: <List size={13} aria-hidden="true" /> },
            ]}
          />
        </div>
      </div>

      {/* Peeking folder cards (hidden when filtering a tag) */}
      {!selectedTag && !selectedFolder && peekingFolders.length > 0 && (
        <section aria-label="Watched folders" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="section-head">
            <span className="label-sm">Watched Folders</span>
          </div>
          <div className="folder-strip">
            {peekingFolders.map((folder) => {
              const thumbs = previewThumbsFor(folder.path);
              const pendingFolder = pendingFolderDeletes[folder.id];
              const folderDurationStyle = pendingFolder
                ? ({ "--delete-duration": `${pendingFolder.durationMs}ms` } as CSSProperties)
                : undefined;
              return (
                <div
                  key={folder.id}
                  role="button"
                  tabIndex={0}
                  className={`folder-card pressable-tile${pendingFolder ? " folder-card--deleting" : ""}`}
                  style={folderDurationStyle}
                  onClick={() => {
                    if (pendingFolder) return;
                    onSelectFolder(folder.path);
                  }}
                  onKeyDown={(event) => {
                    if (pendingFolder) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectFolder(folder.path);
                    }
                  }}
                >
                  <div className="folder-peek" style={{ padding: 0 }}>
                    <div
                      className={`pending-delete-stage${pendingFolder ? " pending-delete-shake" : ""}`}
                      aria-hidden="true"
                    >
                      <div
                        className={pendingFolder ? "pending-delete-degrade" : undefined}
                        style={{
                          display: "flex",
                          alignItems: "flex-end",
                          width: "100%",
                          height: "100%",
                          padding: "0 10px",
                        }}
                      >
                        {thumbs.length > 0 ? (
                          thumbs.map((thumb) => (
                            <span key={thumb.id} className="folder-peek-sheet">
                              <img src={thumb.thumbnail_url} alt="" loading="lazy" />
                            </span>
                          ))
                        ) : (
                          <FolderOpen size={20} style={{ margin: "auto", color: "var(--ink-muted)" }} />
                        )}
                      </div>
                      {pendingFolder && <span className="pending-delete-pixel-mask" />}
                    </div>
                    <AnimatePresence>
                      {pendingFolder && (
                        <PendingDeleteOverlay
                          entry={pendingFolder}
                          label={folder.name}
                          onUndo={() => onUndoFolderDelete(folder.id)}
                        />
                      )}
                    </AnimatePresence>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span
                      className="truncate"
                      style={{
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        opacity: pendingFolder ? 0.55 : 1,
                        transition: "opacity 240ms var(--shelf-ease-out)",
                      }}
                    >
                      {folder.name}
                    </span>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                      {!pendingFolder && (
                        <Tooltip content="Move folder to Trash">
                          <button
                            type="button"
                            className="folder-delete-btn pressable"
                            aria-label={`Delete folder ${folder.name}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onTrashFolder(folder.id);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </Tooltip>
                      )}
                      <span className="count-chip">{folder.file_count}</span>
                    </div>
                  </div>
                  <div
                    className="muted tabular"
                    style={{
                      fontSize: "0.72rem",
                      opacity: pendingFolder ? 0.55 : 1,
                      transition: "opacity 240ms var(--shelf-ease-out)",
                    }}
                  >
                    {pendingFolder
                      ? "Deleting folder…"
                      : `${formatBytes(folder.size_bytes)} · ${folder.privacy === "excluded" ? "AI excluded" : `Synced ${folder.last_scan}`}`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Kind filter pills */}
      <div className="toolbar-row">
        <div className="toolbar-cluster" role="group" aria-label="Filter by file type">
          {(
            [
              ["all", "All"],
              ["image", "Photos"],
              ["video", "Videos"],
              ["document", "Documents"],
              ["audio", "Audio"],
              ["favorites", "Favorites"],
            ] as Array<[TypeFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`filter-pill pressable${typeFilter === key ? " filter-pill--active" : ""}`}
              aria-pressed={typeFilter === key}
              onClick={() => setTypeFilter(key)}
            >
              <span>{label}</span>
              <span className="tabular" style={{ opacity: 0.72, fontSize: "0.7rem" }}>
                {typeCounts[key]}
              </span>
            </button>
          ))}
        </div>

        {checkedIds.length > 0 && (
          <button
            type="button"
            className="btn btn--sm btn--ghost pressable"
            onClick={() => setCheckedIds([])}
          >
            Clear {checkedIds.length} selected
          </button>
        )}
      </div>

      {/* Main Grid / List */}
      {filtered.length === 0 ? (
        <div className="empty-card">
          <h3>No matching files</h3>
          <p>Try clearing the type filter or search term to see more items from your watched folders.</p>
        </div>
      ) : layout === "grid" ? (
        <motion.div
          layout={!isTransitioning}
          className="file-grid"
          transition={SPRING_SMOOTH}
        >
          {filtered.map((file) => {
            const isSelected = selectedId === file.id;
            const isChecked = checkedIds.includes(file.id);
            const pendingDelete = pendingFileDeletes[file.id];
            const tileDurationStyle = pendingDelete
              ? ({ "--delete-duration": `${pendingDelete.durationMs}ms` } as CSSProperties)
              : undefined;
            return (
              <motion.article
                key={file.id}
                layout={!isTransitioning}
                transition={SPRING_SMOOTH}
                style={tileDurationStyle}
                className={`file-tile pressable-tile${isSelected ? " file-tile--selected" : ""}${isChecked ? " file-tile--checked" : ""}${pendingDelete ? " file-tile--deleting" : ""}`}
                onPointerEnter={(event) => {
                  if (!pendingDelete) showHover(file, event.currentTarget);
                }}
                onPointerLeave={hideHover}
                onClick={() => {
                  if (pendingDelete) return;
                  hideHover();
                  onSelectFile(file.id);
                  onOpenPreview(file.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (pendingDelete) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpenPreview(file.id);
                  }
                }}
              >
                <div className="file-tile-media">
                  <div
                    className={`pending-delete-stage${pendingDelete ? " pending-delete-shake" : ""}`}
                  >
                    <div
                      className={pendingDelete ? "pending-delete-degrade" : undefined}
                      style={{ width: "100%", height: "100%" }}
                    >
                      {file.thumbnail_url ? (
                        <img src={file.thumbnail_url} alt={fileName(file.path)} loading="lazy" />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center" }}>
                          <KindBadge kind={file.file_type} size="lg" />
                        </div>
                      )}
                    </div>
                    {pendingDelete && <span className="pending-delete-pixel-mask" aria-hidden="true" />}
                  </div>
                  {!pendingDelete && (
                    <div className="file-tile-overlay">
                      <button
                        type="button"
                        className={`file-check pressable${isChecked ? " file-check--on" : ""}`}
                        aria-label={isChecked ? `Deselect ${fileName(file.path)}` : `Select ${fileName(file.path)}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleChecked(file.id);
                        }}
                      >
                        {isChecked && <Check size={13} strokeWidth={2.6} />}
                      </button>
                      <KindBadge kind={file.file_type} size="sm" />
                    </div>
                  )}
                  <AnimatePresence>
                    {pendingDelete && (
                      <PendingDeleteOverlay
                        entry={pendingDelete}
                        label={fileName(file.path)}
                        onUndo={() => onUndoFileDelete(file.id)}
                      />
                    )}
                  </AnimatePresence>
                </div>
                <div className="file-tile-body">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <span
                      className="file-tile-name"
                      style={{
                        opacity: pendingDelete ? 0.55 : 1,
                        transition: "opacity 240ms var(--shelf-ease-out)",
                      }}
                    >
                      {fileName(file.path)}
                    </span>
                    {!pendingDelete && (
                      <div className="file-tile-actions">
                        <Tooltip content={file.favorite ? "Favorited" : "Add to favorites"}>
                          <button
                            type="button"
                            aria-label="Toggle favorite"
                            className={`fav-btn pressable${file.favorite ? " fav-btn--active" : ""}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onToggleFavorite(file.id);
                            }}
                            style={{ color: file.favorite ? "var(--risk)" : "var(--ink-muted)", display: "inline-flex" }}
                          >
                            <Heart size={13} fill={file.favorite ? "currentColor" : "none"} />
                          </button>
                        </Tooltip>
                        <Tooltip content="Move to Trash">
                          <button
                            type="button"
                            aria-label={`Delete ${fileName(file.path)}`}
                            className="tile-delete-btn pressable"
                            onClick={(event) => {
                              event.stopPropagation();
                              hideHover();
                              onTrashFile(file.id);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                  <div className="file-tile-meta tabular">
                    <span>{pendingDelete ? "Moving to Trash…" : formatBytes(file.size_bytes)}</span>
                    <span>{pendingDelete ? "" : formatShortDate(file.captured_at)}</span>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      ) : (
        <div className="table-shell">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 38 }} aria-label="Select" />
                <th>Name</th>
                <th>Type</th>
                <th>Folder</th>
                <th style={{ textAlign: "right" }}>Size</th>
                <th style={{ textAlign: "right" }}>Captured</th>
                <th style={{ width: 118, textAlign: "right" }} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((file) => {
                const isSelected = selectedId === file.id;
                const isChecked = checkedIds.includes(file.id);
                const pendingDelete = pendingFileDeletes[file.id];
                const rowDurationStyle = pendingDelete
                  ? ({ "--delete-duration": `${pendingDelete.durationMs}ms` } as CSSProperties)
                  : undefined;
                return (
                  <tr
                    key={file.id}
                    style={rowDurationStyle}
                    className={`file-row${isSelected ? " file-row--selected" : ""}${isChecked ? " file-row--checked" : ""}${pendingDelete ? " file-row--deleting" : ""}`}
                    onClick={() => {
                      if (!pendingDelete) onSelectFile(file.id);
                    }}
                    onDoubleClick={() => {
                      if (!pendingDelete) onOpenPreview(file.id);
                    }}
                  >
                    <td>
                      {!pendingDelete && (
                        <button
                          type="button"
                          className={`file-check pressable${isChecked ? " file-check--on" : ""}`}
                          aria-label={isChecked ? `Deselect ${fileName(file.path)}` : `Select ${fileName(file.path)}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleChecked(file.id);
                          }}
                        >
                          {isChecked && <Check size={13} strokeWidth={2.6} />}
                        </button>
                      )}
                    </td>
                    <td>
                      <span className="file-row-name">
                        <span className={pendingDelete ? "pending-delete-row-icon pending-delete-shake" : "pending-delete-row-icon"}>
                          <span className={pendingDelete ? "pending-delete-degrade" : undefined}>
                            <KindBadge kind={file.file_type} size="sm" />
                          </span>
                        </span>
                        <span className={`truncate${pendingDelete ? " file-row-dim" : ""}`}>{fileName(file.path)}</span>
                        {!pendingDelete && file.favorite && (
                          <Heart size={12} fill="var(--risk)" stroke="var(--risk)" aria-label="Favorite" />
                        )}
                      </span>
                    </td>
                    <td className={pendingDelete ? "file-row-dim" : undefined}>{kindLabel(file.file_type)}</td>
                    <td className={`mono muted truncate${pendingDelete ? " file-row-dim" : ""}`} style={{ maxWidth: 220 }}>{file.folder ?? "/"}</td>
                    <td className={`tabular${pendingDelete ? " file-row-dim" : ""}`} style={{ textAlign: "right" }}>{formatBytes(file.size_bytes)}</td>
                    <td className={`tabular muted${pendingDelete ? " file-row-dim" : ""}`} style={{ textAlign: "right" }}>
                      {formatShortDate(file.captured_at)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <AnimatePresence mode="wait">
                        {pendingDelete ? (
                          <PendingDeleteOverlay
                            key="undo"
                            compact
                            entry={pendingDelete}
                            label={fileName(file.path)}
                            onUndo={() => onUndoFileDelete(file.id)}
                          />
                        ) : (
                          <Tooltip key="trash" content="Move to Trash">
                            <button
                              type="button"
                              className="row-delete-btn pressable"
                              aria-label={`Delete ${fileName(file.path)}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                onTrashFile(file.id);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </Tooltip>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Floating Batch Operations Bar (FeatureList Phase 1) */}
      <AnimatePresence>
        {checkedIds.length > 0 && (
          <motion.div
            className="batch-bar"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="count-chip">{checkedIds.length}</span>
              <span style={{ fontWeight: 600, fontSize: "0.84375rem" }}>
                {checkedIds.length === 1 ? "file selected" : "files selected"}
              </span>
            </div>
            <div className="toolbar-cluster">
              <button
                type="button"
                className="btn btn--sm btn--primary pressable"
                onClick={() => {
                  onBatchCurate(checkedIds);
                  setCheckedIds([]);
                }}
              >
                <Sparkles size={13} aria-hidden="true" />
                Curate with AI
              </button>
              <button
                type="button"
                className="btn btn--sm pressable"
                onClick={() => {
                  onBatchFavorite(checkedIds);
                  setCheckedIds([]);
                }}
              >
                <Heart size={13} aria-hidden="true" />
                Favorite
              </button>
              <button type="button" className="btn btn--sm pressable" onClick={() => setCheckedIds([])}>
                <Tag size={13} aria-hidden="true" />
                Tag
              </button>
              <button type="button" className="btn btn--sm pressable" onClick={() => setCheckedIds([])}>
                <Download size={13} aria-hidden="true" />
                Export
              </button>
              <button
                type="button"
                className="btn btn--sm btn--danger pressable"
                onClick={() => {
                  onBatchTrash(checkedIds);
                  setCheckedIds([]);
                }}
              >
                <Trash2 size={13} aria-hidden="true" />
                Trash
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <FileHoverCard hover={hover} />
    </div>
  );
}
