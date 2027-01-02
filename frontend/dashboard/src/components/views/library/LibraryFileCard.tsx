import { Check, Heart, Trash2 } from "lucide-react";
import { AnimatePresence } from "motion/react";
import type { DragEvent, PointerEvent as ReactPointerEvent } from "react";
import { fileName, formatBytes, formatShortDate } from "../../../lib/format";
import type { PendingDeleteEntry } from "../../../lib/usePendingDeletes";
import type { FileSummary } from "../../../types";
import { KindBadge } from "../../ui/KindBadge";
import { LazyThumbnail } from "../../ui/LazyThumbnail";
import { PendingDeleteMosaic } from "../../ui/PendingDeleteMosaic";
import { PendingDeleteOverlay } from "../../ui/PendingDeleteOverlay";
import { Tooltip } from "../../ui/Tooltip";

interface LibraryFileCardProps {
  file: FileSummary;
  index: number;
  isSelected: boolean;
  isChecked: boolean;
  pendingDelete?: PendingDeleteEntry;
  isTransitioning: boolean;
  tabbable: boolean;
  onOpen: (fileId: number) => void;
  onSelect: (fileId: number) => void;
  onToggleChecked: (fileId: number) => void;
  onToggleFavorite: (fileId: number) => void;
  onTrash: (fileId: number) => void;
  onUndoDelete: (fileId: number) => void;
  onHoverEnter: (file: FileSummary, target: HTMLElement) => void;
  onHoverLeave: () => void;
  onContextMenu: (file: FileSummary, x: number, y: number) => void;
  onDragStart: (file: FileSummary, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onFocusTile: (fileId: number) => void;
}

export function LibraryFileCard({
  file,
  index,
  isSelected,
  isChecked,
  pendingDelete,
  isTransitioning,
  tabbable,
  onOpen,
  onSelect,
  onToggleChecked,
  onToggleFavorite,
  onTrash,
  onUndoDelete,
  onHoverEnter,
  onHoverLeave,
  onContextMenu,
  onDragStart,
  onDragEnd,
  onFocusTile,
}: LibraryFileCardProps) {
  const isDeleting = Boolean(pendingDelete && !pendingDelete.restoring);

  return (
    <article
      data-library-tile={file.id}
      data-tile-index={index}
      data-transitioning={isTransitioning ? "true" : undefined}
      tabIndex={tabbable ? 0 : -1}
      draggable={!pendingDelete}
      onFocus={() => onFocusTile(file.id)}
      onDragStart={(event) => onDragStart(file, event)}
      onDragEnd={onDragEnd}
      onContextMenu={(event) => {
        event.preventDefault();
        onContextMenu(file, event.clientX, event.clientY);
      }}
      className={`file-tile pressable-tile${isSelected ? " file-tile--selected" : ""}${isChecked ? " file-tile--checked" : ""}${isDeleting ? " file-tile--deleting pending-delete-shake" : ""}`}
      onPointerEnter={(event: ReactPointerEvent<HTMLElement>) => {
        if (!pendingDelete) onHoverEnter(file, event.currentTarget);
      }}
      onPointerLeave={onHoverLeave}
      onClick={() => {
        if (pendingDelete) return;
        onHoverLeave();
        onSelect(file.id);
        onOpen(file.id);
      }}
      role="button"
      aria-label={`${fileName(file.path)} — open preview`}
      onKeyDown={(event) => {
        if (pendingDelete) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(file.id);
        }
      }}
    >
      <div className="file-tile-media">
        <LazyThumbnail
          file={file}
          alt={fileName(file.path)}
          eager={index < 4}
          sizes="(max-width: 640px) 100vw, (max-width: 1080px) 50vw, 260px"
        />
        {!isDeleting && (
          <div className="file-tile-overlay">
            {pendingDelete ? (
              <span />
            ) : (
              <button
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                className={`file-check pressable${isChecked ? " file-check--on" : ""}`}
                aria-label={isChecked ? `Deselect ${fileName(file.path)}` : `Select ${fileName(file.path)}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleChecked(file.id);
                }}
              >
                {isChecked && <Check size={12} strokeWidth={2.8} />}
              </button>
            )}
            <KindBadge kind={file.file_type} size="sm" />
          </div>
        )}
        {pendingDelete && (
          <PendingDeleteMosaic
            entry={pendingDelete}
            sources={[file.thumbnail_url]}
            seed={file.content_hash ?? file.path}
          />
        )}
      </div>
      <div className="file-tile-body">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <span
            className="file-tile-name"
            style={{
              opacity: isDeleting ? 0.55 : 1,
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
                    onHoverLeave();
                    onTrash(file.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </Tooltip>
            </div>
          )}
        </div>
        <div className="file-tile-meta tabular">
          <span>{isDeleting ? "Moving to Trash…" : formatBytes(file.size_bytes)}</span>
          <span>{isDeleting ? "" : formatShortDate(file.captured_at)}</span>
        </div>
      </div>
      <AnimatePresence>
        {isDeleting && pendingDelete && (
          <PendingDeleteOverlay
            entry={pendingDelete}
            label={fileName(file.path)}
            shakeCounter="card"
            onUndo={() => onUndoDelete(file.id)}
          />
        )}
      </AnimatePresence>
    </article>
  );
}
