import {
  Check,
  Clock,
  Download,
  FolderOpen,
  Heart,
  LayoutGrid,
  List,
  RefreshCw,
  Rows3,
  Rows4,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { fileName, formatBytes } from "../../lib/format";
import { glassPanelVariants, SPRING_SMOOTH } from "../../lib/motion";
import {
  PREFERENCE_KEYS,
  readStringPreference,
  writeStorageValue,
} from "../../lib/preferences";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { useRovingTabIndex } from "../../lib/useRovingTabIndex";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { useVirtualWindow } from "../../lib/useVirtualWindow";
import { useWorkspace } from "../../state/WorkspaceContext";
import type { FileSummary, FileType, WatchedFolder } from "../../types";
import { Breadcrumbs, type BreadcrumbItem } from "../ui/Breadcrumbs";
import { ContextMenu, type ContextMenuAction } from "../ui/ContextMenu";
import { DismissibleCallout } from "../ui/DismissibleCallout";
import { Dropdown } from "../ui/Dropdown";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { FileHoverCard, useFileHoverCard } from "../ui/FileHoverCard";
import { KindBadge } from "../ui/KindBadge";
import { PendingDeleteMosaic } from "../ui/PendingDeleteMosaic";
import { PendingDeleteOverlay } from "../ui/PendingDeleteOverlay";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Skeleton, SkeletonFileGrid, SkeletonTable } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";
import { Tooltip } from "../ui/Tooltip";
import { LibraryFileCard } from "./library/LibraryFileCard";
import { LibraryFileTable } from "./library/LibraryFileTable";
import { SelectedFilesChips } from "./library/SelectedFilesChips";

type TypeFilter = "all" | FileType | "favorites";
type SortKey = "recent" | "name" | "size";
type LayoutMode = "grid" | "list";
type DensityMode = "comfortable" | "compact";

const PAGE_SIZE = 24;
const TYPE_FILTER_OPTIONS: Array<[TypeFilter, string]> = [
  ["all", "All"],
  ["image", "Photos"],
  ["video", "Videos"],
  ["document", "Documents"],
  ["audio", "Audio"],
  ["favorites", "Favorites"],
];
const TYPE_FILTER_KEYS = TYPE_FILTER_OPTIONS.map(([key]) => key);
const SORT_KEYS: SortKey[] = ["recent", "name", "size"];

function isTypeFilter(value: string | null): value is TypeFilter {
  return value !== null && (TYPE_FILTER_KEYS as string[]).includes(value);
}

function isSortKey(value: string | null): value is SortKey {
  return value !== null && (SORT_KEYS as string[]).includes(value);
}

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
  onRetry?: () => void;
  onOpenSettings?: () => void;
  onOpenWizard?: () => void;
  lastUpdatedLabel?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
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
  onRetry,
  onOpenSettings,
  onOpenWizard,
  lastUpdatedLabel,
  refreshing = false,
  onRefresh,
}: LibraryViewProps) {
  const { query, lastNavigationSource, navigationSeq, updateQueryParams } = useWorkspace();

  const [layout, setLayout] = useState<LayoutMode>(() => {
    const fromUrl = query.view;
    if (fromUrl === "grid" || fromUrl === "list") return fromUrl;
    return readStringPreference(PREFERENCE_KEYS.libraryLayout, ["grid", "list"], "grid");
  });
  const [density, setDensity] = useState<DensityMode>(() => {
    const fromUrl = query.density;
    if (fromUrl === "compact" || fromUrl === "comfortable") return fromUrl;
    return readStringPreference(PREFERENCE_KEYS.libraryDensity, ["comfortable", "compact"], "comfortable");
  });
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() =>
    isTypeFilter(query.type ?? null) ? (query.type as TypeFilter) : "all",
  );
  const [sortBy, setSortBy] = useState<SortKey>(() =>
    isSortKey(query.sort ?? null) ? (query.sort as SortKey) : "recent",
  );
  const [filterQuery, setFilterQuery] = useState(() => query.q ?? "");
  const [checkedIds, setCheckedIds] = useState<number[]>([]);
  const [gridFocusId, setGridFocusId] = useState<number | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [contextMenu, setContextMenu] = useState<{ file: FileSummary; x: number; y: number } | null>(null);
  const [dragFile, setDragFile] = useState<FileSummary | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const { hover, showHover, hideHover } = useFileHoverCard(280);

  const debouncedFilterQuery = useDebouncedValue(filterQuery, 300);

  // Rehydrate filter state when browser Back/Forward or fresh navigation changes the URL.
  useEffect(() => {
    if (lastNavigationSource === "replace") return;
    const urlView = query.view;
    const urlDensity = query.density;
    const nextLayout: LayoutMode =
      urlView === "list" || urlView === "grid"
        ? urlView
        : readStringPreference(PREFERENCE_KEYS.libraryLayout, ["grid", "list"], "grid");
    const nextDensity: DensityMode =
      urlDensity === "compact" || urlDensity === "comfortable"
        ? urlDensity
        : readStringPreference(PREFERENCE_KEYS.libraryDensity, ["comfortable", "compact"], "comfortable");
    setLayout(nextLayout);
    setDensity(nextDensity);
    setTypeFilter(isTypeFilter(query.type ?? null) ? (query.type as TypeFilter) : "all");
    setSortBy(isSortKey(query.sort ?? null) ? (query.sort as SortKey) : "recent");
    setFilterQuery(query.q ?? "");
    // navigationSeq intentionally triggers rehydration on location changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationSeq, lastNavigationSource]);

  useEffect(() => {
    updateQueryParams({ q: debouncedFilterQuery.trim() || null });
  }, [debouncedFilterQuery, updateQueryParams]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [filterQuery, selectedFolder, selectedTag, sortBy, typeFilter]);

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

  const displayed = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);
  const remainingCount = Math.max(0, filtered.length - displayed.length);

  const gridVirtual = useVirtualWindow({
    itemCount: displayed.length,
    threshold: 48,
    minColumnWidth: density === "compact" ? 176 : 232,
    gap: density === "compact" ? 14 : 18,
    tileBodyHeight: 69,
  });
  const listVirtual = useVirtualWindow({
    itemCount: displayed.length,
    threshold: 48,
    fixedRowHeight: 52,
  });

  const visibleGridFiles = gridVirtual.virtualized
    ? displayed.slice(gridVirtual.startIndex, gridVirtual.endIndex)
    : displayed;
  const visibleListFiles = listVirtual.virtualized
    ? displayed.slice(listVirtual.startIndex, listVirtual.endIndex)
    : displayed;

  const allSelected = displayed.length > 0 && displayed.every((file) => checkedIds.includes(file.id));
  const someSelected = displayed.some((file) => checkedIds.includes(file.id));
  const selectedFiles = useMemo(() => {
    const fileById = new Map(files.map((file) => [file.id, file]));
    return checkedIds.flatMap((id) => {
      const file = fileById.get(id);
      return file ? [file] : [];
    });
  }, [checkedIds, files]);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [allSelected, someSelected]);

  const toggleChecked = useCallback((id: number) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const toggleSelectAll = useCallback(() => {
    const visibleIds = displayed.map((file) => file.id);
    setCheckedIds((prev) => {
      if (visibleIds.length > 0 && visibleIds.every((id) => prev.includes(id))) {
        return prev.filter((id) => !visibleIds.includes(id));
      }
      return Array.from(new Set([...prev, ...visibleIds]));
    });
  }, [displayed]);

  const roving = useRovingTabIndex({ count: TYPE_FILTER_OPTIONS.length, orientation: "horizontal" });

  const changeLayout = (next: LayoutMode) => {
    setLayout(next);
    writeStorageValue(PREFERENCE_KEYS.libraryLayout, next);
    updateQueryParams({ view: next === "grid" ? null : next }, { replace: false });
  };
  const toggleDensity = () => {
    const next: DensityMode = density === "compact" ? "comfortable" : "compact";
    setDensity(next);
    writeStorageValue(PREFERENCE_KEYS.libraryDensity, next);
    updateQueryParams({ density: next === "comfortable" ? null : next }, { replace: false });
  };
  const changeTypeFilter = (next: TypeFilter) => {
    setTypeFilter(next);
    updateQueryParams({ type: next === "all" ? null : next }, { replace: false });
  };
  const changeSortBy = (next: SortKey) => {
    setSortBy(next);
    updateQueryParams({ sort: next === "recent" ? null : next }, { replace: false });
  };
  const changeFilterQuery = (next: string) => {
    setFilterQuery(next);
  };

  const clearAllFilters = () => {
    onSelectFolder(null);
    onSelectTag(null);
    setTypeFilter("all");
    setFilterQuery("");
    setSortBy("recent");
    updateQueryParams({ type: null, q: null, sort: null });
  };

  const handleGridKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const tile = (event.target as HTMLElement).closest<HTMLElement>("[data-library-tile]");
    if (!tile || !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    const tiles = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-library-tile]"));
    if (tiles.length === 0) return;
    event.preventDefault();
    const currentIndex = tiles.indexOf(tile);
    const columns = Math.max(
      1,
      window.getComputedStyle(event.currentTarget).gridTemplateColumns.split(" ").filter(Boolean).length,
    );
    const delta =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? columns : -columns;
    const nextIndex = Math.min(tiles.length - 1, Math.max(0, currentIndex + delta));
    tiles[nextIndex]?.focus();
  };

  const handleDragStart = (file: FileSummary, event: DragEvent<HTMLElement>) => {
    setDragFile(file);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(file.id));
    const ghost = document.createElement("div");
    ghost.className = "drag-ghost";
    ghost.textContent = fileName(file.path);
    document.body.appendChild(ghost);
    event.dataTransfer.setDragImage(ghost, 16, 16);
    window.setTimeout(() => ghost.remove(), 0);
  };

  const handleDragEnd = () => {
    setDragFile(null);
    setDropActive(false);
  };

  const handleDropTrash = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (dragFile) {
      hideHover();
      onTrashFile(dragFile.id);
    }
    setDragFile(null);
    setDropActive(false);
  };

  const ariaTypeLabel = (key: TypeFilter) =>
    TYPE_FILTER_OPTIONS.find(([optionKey]) => optionKey === key)?.[1] ?? key;

  const activeFilterChips: Array<{ id: string; label: string; onRemove: () => void }> = [];
  if (selectedFolder) {
    activeFilterChips.push({
      id: "folder",
      label: `Folder: ${fileName(selectedFolder)}`,
      onRemove: () => onSelectFolder(null),
    });
  }
  if (selectedTag) {
    activeFilterChips.push({ id: "tag", label: `Tag: #${selectedTag}`, onRemove: () => onSelectTag(null) });
  }
  if (typeFilter !== "all") {
    activeFilterChips.push({
      id: "type",
      label: `Type: ${ariaTypeLabel(typeFilter)}`,
      onRemove: () => changeTypeFilter("all"),
    });
  }
  if (filterQuery.trim()) {
    activeFilterChips.push({
      id: "query",
      label: `Search: “${filterQuery.trim()}”`,
      onRemove: () => changeFilterQuery(""),
    });
  }
  if (sortBy !== "recent") {
    activeFilterChips.push({
      id: "sort",
      label: `Sort: ${sortBy === "name" ? "Name" : "Size"}`,
      onRemove: () => changeSortBy("recent"),
    });
  }

  const contextActions: ContextMenuAction[] = contextMenu
    ? [
        {
          id: "open",
          label: "Open preview",
          icon: <FolderOpen size={13} />,
          onSelect: () => {
            onSelectFile(contextMenu.file.id);
            onOpenPreview(contextMenu.file.id);
          },
        },
        {
          id: "favorite",
          label: contextMenu.file.favorite ? "Remove favorite" : "Add to favorites",
          icon: <Heart size={13} />,
          onSelect: () => onToggleFavorite(contextMenu.file.id),
        },
        {
          id: "select",
          label: checkedIds.includes(contextMenu.file.id) ? "Deselect file" : "Select file",
          icon: <Check size={13} />,
          onSelect: () => toggleChecked(contextMenu.file.id),
        },
        {
          id: "trash",
          label: "Move to Trash",
          icon: <Trash2 size={13} />,
          tone: "danger",
          onSelect: () => onTrashFile(contextMenu.file.id),
        },
      ]
    : [];

  if (loading) {
    return (
      <div className="view-stack">
        <div className="section-head">
          <div className="section-title-group">
            <Skeleton width={124} height={26} radius="var(--r-sm)" />
            <Skeleton width={34} height={19} radius="var(--r-pill)" />
          </div>
          <div className="toolbar-cluster">
            <Skeleton width={168} height={32} radius="var(--r-pill)" />
            <Skeleton width={96} height={30} radius="var(--r-pill)" />
            <Skeleton width={118} height={30} radius="var(--r-pill)" />
          </div>
        </div>
        <div className="toolbar-row">
          <div className="toolbar-cluster">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} width={78} height={30} radius="var(--r-pill)" />
            ))}
          </div>
        </div>
        {layout === "grid" ? <SkeletonFileGrid count={10} /> : <SkeletonTable rows={8} />}
      </div>
    );
  }

  if (error) {
    return (
      <div className="view-stack">
        <ErrorState
          code="API unreachable"
          title="Unable to reach the orchestration service"
          description={
            <>
              {error}. Your files are safe on disk — Shelf just can’t read the local index right now.
              You can retry, or explore the interactive preview library while the service reconnects.
            </>
          }
          onRetry={onRetry}
          actions={
            <button type="button" className="btn pressable" onClick={onSwitchToPreview}>
              Explore preview library
            </button>
          }
        />
      </div>
    );
  }

  if (files.length === 0) {
    const isFirstRun = folders.length === 0;
    if (isFirstRun) {
      return (
        <div className="view-stack">
          <EmptyState
            tone="zero"
            icon={<KindBadge kind="image" size="lg" />}
            eyebrow="First run"
            title="Your photos, documents, and media — finally searchable"
            description="Shelf watches the folders you choose, builds thumbnails and metadata locally, and makes everything instantly searchable without uploading your files."
            actions={[
              {
                label: "Set up watched folders",
                onClick: onOpenWizard ?? onOpenSettings ?? onSwitchToPreview,
                primary: true,
              },
              ...(onOpenSettings
                ? [{ label: "Open Settings", onClick: onOpenSettings }]
                : []),
            ]}
          >
            <ul className="zero-state-values">
              <li>Private by default — files stay on your device</li>
              <li>Watcher picks up new and renamed files automatically</li>
              <li>Optional local or opt-in cloud AI search</li>
            </ul>
          </EmptyState>
        </div>
      );
    }
    return (
      <div className="view-stack">
        <EmptyState
          tone="neutral"
          icon={<KindBadge kind="image" size="lg" />}
          eyebrow={isLiveEmpty ? "Connected · empty library" : "Empty library"}
          title={isLiveEmpty ? "No indexed files yet" : "Nothing indexed in your watched folders yet"}
          description="The library request succeeded, but there are no files in the index. Add a folder, adjust ignore rules, or trigger a rescan from Settings."
          actions={[
            { label: "Open Settings", onClick: onOpenSettings ?? onSwitchToPreview, primary: true },
            { label: "Explore preview data", onClick: onSwitchToPreview },
          ]}
        />
      </div>
    );
  }

  const peekingFolders = folders.slice(0, 4);
  const previewThumbsFor = (folderPath: string) =>
    files
      .filter((file) => file.path.startsWith(folderPath) && file.thumbnail_url)
      .slice(0, 3);

  const breadcrumbItems: BreadcrumbItem[] = [
    {
      label: "Library",
      onClick: selectedFolder || selectedTag ? () => {
        onSelectFolder(null);
        onSelectTag(null);
      } : undefined,
    },
  ];
  if (selectedFolder) {
    const segments = selectedFolder.split("/").filter(Boolean);
    segments.forEach((segment, index) => {
      const cumulative = `/${segments.slice(0, index + 1).join("/")}`;
      breadcrumbItems.push({
        label: segment,
        onClick: index === segments.length - 1 ? undefined : () => onSelectFolder(cumulative),
      });
    });
  }
  if (selectedTag) {
    breadcrumbItems.push({ label: `#${selectedTag}` });
  }
  const selectedFile = selectedId !== null ? files.find((file) => file.id === selectedId) : null;
  if (selectedFile && (selectedFolder || selectedTag)) {
    breadcrumbItems.push({ label: fileName(selectedFile.path), mono: true });
  }

  return (
    <div className="view-stack">
      <Breadcrumbs items={breadcrumbItems} ariaLabel="Library location" />
      {!selectedFolder && !selectedTag && (
        <DismissibleCallout
          storageKey={`${PREFERENCE_KEYS.coachMarks}:library-v1`}
          tone="coach"
          title="Tip: quick file actions"
        >
          Drag a tile onto the Trash drop zone to remove it, right-click any tile for actions, or
          press <kbd className="kbd">?</kbd> for the keyboard shortcut sheet.
        </DismissibleCallout>
      )}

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
          {lastUpdatedLabel && (
            <span className="stale-indicator">
              <Clock size={11} aria-hidden="true" />
              Updated {lastUpdatedLabel}
            </span>
          )}
        </div>

        <div className="toolbar-cluster">
          {onRefresh && (
            <Tooltip content={refreshing ? "Refreshing library…" : "Refresh library"}>
              <button
                type="button"
                className="btn btn--icon btn--sm pressable"
                aria-label="Refresh library"
                aria-busy={refreshing}
                disabled={refreshing}
                onClick={onRefresh}
              >
                {refreshing ? <Spinner size={13} label="Refreshing" /> : <RefreshCw size={13} aria-hidden="true" />}
              </button>
            </Tooltip>
          )}
          <input
            type="search"
            className="input"
            value={filterQuery}
            onChange={(event) => changeFilterQuery(event.target.value)}
            placeholder="Filter current view…"
            aria-label="Filter current view"
            style={{ width: 200, height: 32, borderRadius: "var(--r-pill)" }}
          />

          <Dropdown
            pill
            prefix="Sort"
            ariaLabel="Sort files"
            value={sortBy}
            onChange={changeSortBy}
            options={[
              { value: "recent", label: "Recent" },
              { value: "name", label: "Name" },
              { value: "size", label: "Size" },
            ]}
          />

          <Tooltip content={density === "compact" ? "Comfortable tiles" : "Compact tiles"}>
            <button
              type="button"
              className="btn btn--icon btn--sm pressable"
              aria-label={density === "compact" ? "Use comfortable tile density" : "Use compact tile density"}
              aria-pressed={density === "compact"}
              onClick={toggleDensity}
            >
              {density === "compact" ? <Rows3 size={14} aria-hidden="true" /> : <Rows4 size={14} aria-hidden="true" />}
            </button>
          </Tooltip>

          <SegmentedControl
            id="library-layout-mode"
            ariaLabel="Library layout"
            value={layout}
            onChange={changeLayout}
            options={[
              { value: "grid", label: "Grid", icon: <LayoutGrid size={13} aria-hidden="true" /> },
              { value: "list", label: "List", icon: <List size={13} aria-hidden="true" /> },
            ]}
          />
        </div>
      </div>

      {/* Peeking folder cards (hidden when filtering a tag/folder) */}
      {!selectedTag && !selectedFolder && peekingFolders.length > 0 && (
        <section aria-label="Watched folders" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="section-head">
            <span className="label-sm">Watched Folders</span>
          </div>
          <div className="folder-strip">
            {peekingFolders.map((folder) => {
              const thumbs = previewThumbsFor(folder.path);
              const pendingFolder = pendingFolderDeletes[folder.id];
              const isDeleting = Boolean(pendingFolder && !pendingFolder.restoring);
              return (
                <div
                  key={folder.id}
                  role="button"
                  tabIndex={0}
                  className={`folder-card pressable-tile${isDeleting ? " folder-card--deleting pending-delete-shake" : ""}`}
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
                  <div className="folder-peek" style={{ padding: 0 }} aria-hidden="true">
                    <div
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
                    {pendingFolder && (
                      <PendingDeleteMosaic
                        entry={pendingFolder}
                        sources={thumbs.map((thumb) => thumb.thumbnail_url)}
                        seed={folder.id}
                      />
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span
                      className="truncate"
                      style={{
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        opacity: isDeleting ? 0.55 : 1,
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
                      opacity: isDeleting ? 0.55 : 1,
                      transition: "opacity 240ms var(--shelf-ease-out)",
                    }}
                  >
                    {isDeleting
                      ? "Deleting folder…"
                      : `${formatBytes(folder.size_bytes)} · ${folder.privacy === "excluded" ? "AI excluded" : `Synced ${folder.last_scan}`}`}
                  </div>
                  <AnimatePresence>
                    {isDeleting && pendingFolder && (
                      <PendingDeleteOverlay
                        entry={pendingFolder}
                        label={folder.name}
                        shakeCounter="card"
                        onUndo={() => onUndoFolderDelete(folder.id)}
                      />
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter pills + selection row */}
      <div className="library-filter-toolbar">
        <div className="toolbar-row">
          <div
            className="toolbar-cluster"
            role="group"
            aria-label="Filter by file type"
            onKeyDown={roving.onKeyDown}
          >
            {TYPE_FILTER_OPTIONS.map(([key, label], index) => {
              const itemProps = roving.getItemProps(index);
              return (
                <button
                  key={key}
                  type="button"
                  {...itemProps}
                  className={`filter-pill pressable${typeFilter === key ? " filter-pill--active" : ""}`}
                  aria-pressed={typeFilter === key}
                  onClick={() => changeTypeFilter(key)}
                >
                  <span>{label}</span>
                  <span className="tabular" style={{ opacity: 0.72, fontSize: "0.7rem" }}>
                    {typeCounts[key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="toolbar-cluster">
            <label className="select-all-control">
              <input
                ref={selectAllRef}
                type="checkbox"
                className="select-all-checkbox"
                checked={allSelected}
                onChange={toggleSelectAll}
                disabled={displayed.length === 0}
              />
              <span className="label-sm">
                {allSelected ? "Deselect all" : someSelected ? `${checkedIds.length} selected` : "Select all"}
              </span>
            </label>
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
        </div>

        {activeFilterChips.length > 0 && (
          <div className="active-filter-row" role="group" aria-label="Active filters">
            {activeFilterChips.map((chip) => (
              <span key={chip.id} className="filter-chip">
                <span className="truncate">{chip.label}</span>
                <button
                  type="button"
                  className="filter-chip-remove pressable"
                  aria-label={`Remove ${chip.label}`}
                  onClick={chip.onRemove}
                >
                  <X size={11} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button type="button" className="btn btn--sm btn--ghost pressable" onClick={clearAllFilters}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Main Grid / List */}
      {filtered.length === 0 ? (
        <EmptyState
          tone="neutral"
          title="No files match these filters"
          description="Your library has files, but none match the current folder, tag, type, or text filter. Clear filters to see everything again."
          actions={[
            { label: "Clear all filters", onClick: clearAllFilters, primary: true },
            ...(filterQuery.trim()
              ? [{ label: "Clear search text", onClick: () => changeFilterQuery("") }]
              : []),
          ]}
        />
      ) : layout === "grid" ? (
        <div
          ref={gridVirtual.containerRef}
          className={`file-grid file-grid--${density}`}
          onKeyDown={handleGridKeyDown}
        >
          {gridVirtual.topPadding > 0 && (
            <div className="file-grid-spacer" style={{ height: gridVirtual.topPadding }} aria-hidden="true" />
          )}
          {visibleGridFiles.map((file, sliceIndex) => {
            const index = gridVirtual.virtualized ? gridVirtual.startIndex + sliceIndex : sliceIndex;
            const effectiveFocusId =
              gridFocusId !== null && displayed.some((item) => item.id === gridFocusId)
                ? gridFocusId
                : displayed[0]?.id ?? null;
            return (
              <LibraryFileCard
                key={file.id}
                file={file}
                index={index}
                isSelected={selectedId === file.id}
                isChecked={checkedIds.includes(file.id)}
                pendingDelete={pendingFileDeletes[file.id]}
                isTransitioning={isTransitioning}
                tabbable={effectiveFocusId === file.id}
                onOpen={onOpenPreview}
                onSelect={onSelectFile}
                onToggleChecked={toggleChecked}
                onToggleFavorite={onToggleFavorite}
                onTrash={onTrashFile}
                onUndoDelete={onUndoFileDelete}
                onHoverEnter={showHover}
                onHoverLeave={hideHover}
                onContextMenu={(targetFile, x, y) => {
                  hideHover();
                  setContextMenu({ file: targetFile, x, y });
                }}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onFocusTile={setGridFocusId}
              />
            );
          })}
          {gridVirtual.bottomPadding > 0 && (
            <div className="file-grid-spacer" style={{ height: gridVirtual.bottomPadding }} aria-hidden="true" />
          )}
        </div>
      ) : (
        <LibraryFileTable
          containerRef={listVirtual.containerRef}
          files={visibleListFiles}
          selectedId={selectedId}
          checkedIds={checkedIds}
          pendingFileDeletes={pendingFileDeletes}
          allSelected={allSelected}
          someSelected={someSelected}
          onToggleSelectAll={toggleSelectAll}
          onSelect={onSelectFile}
          onOpen={onOpenPreview}
          onToggleChecked={toggleChecked}
          onTrash={onTrashFile}
          onUndoDelete={onUndoFileDelete}
          onContextMenu={(targetFile, x, y) => {
            hideHover();
            setContextMenu({ file: targetFile, x, y });
          }}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          topPadding={listVirtual.topPadding}
          bottomPadding={listVirtual.bottomPadding}
        />
      )}

      {/* Explicit "Load more" pagination (chosen over infinite scroll) */}
      {filtered.length > 0 && (
        <div className="load-more-row">
          <span className="muted tabular" style={{ fontSize: "0.76rem" }}>
            Showing {displayed.length} of {filtered.length}
            {remainingCount > 0 ? ` · ${remainingCount} more` : ""}
          </span>
          {remainingCount > 0 && (
            <button
              type="button"
              className="btn btn--sm btn--primary pressable"
              onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            >
              Load {Math.min(PAGE_SIZE, remainingCount)} more
            </button>
          )}
        </div>
      )}

      {/* Floating Batch Operations Bar */}
      <AnimatePresence>
        {checkedIds.length > 0 && (
          <motion.div
            className="batch-bar"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
            role="region"
            aria-label="Bulk actions for selected files"
          >
            <div className="batch-bar-summary">
              <div className="batch-bar-count">
                <span className="count-chip">{checkedIds.length}</span>
                <span style={{ fontWeight: 600, fontSize: "0.84375rem" }}>
                  {checkedIds.length === 1 ? "file selected" : "files selected"}
                </span>
              </div>
              <SelectedFilesChips files={selectedFiles} onRemove={toggleChecked} />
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

      {/* Drag-to-trash drop target with highlight feedback */}
      <AnimatePresence>
        {dragFile && (
          <motion.div
            className={`trash-dropzone${dropActive ? " trash-dropzone--active" : ""}`}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={SPRING_SMOOTH}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={handleDropTrash}
            role="region"
            aria-label="Drop file here to move to Trash"
          >
            <Trash2 size={16} aria-hidden="true" />
            <span>
              Drop <strong>{fileName(dragFile.path)}</strong> to move to Trash
            </span>
            {dropActive && <span className="trash-dropzone-hint">Release to remove</span>}
          </motion.div>
        )}
      </AnimatePresence>

      <FileHoverCard hover={hover} />
      <ContextMenu
        open={Boolean(contextMenu)}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        actions={contextActions}
        onClose={() => setContextMenu(null)}
        ariaLabel={contextMenu ? `Actions for ${fileName(contextMenu.file.path)}` : "File actions"}
      />
    </div>
  );
}
