import { Check, Heart, Trash2 } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, type DragEvent, type RefObject } from "react";
import { fileName, formatBytes, formatShortDate } from "../../../lib/format";
import type { PendingDeleteEntry } from "../../../lib/usePendingDeletes";
import type { FileSummary } from "../../../types";
import { KindBadge, kindLabel } from "../../ui/KindBadge";
import { PendingDeleteMosaic } from "../../ui/PendingDeleteMosaic";
import { PendingDeleteOverlay } from "../../ui/PendingDeleteOverlay";
import { Tooltip } from "../../ui/Tooltip";

interface LibraryFileTableProps {
  containerRef: RefObject<HTMLDivElement | null>;
  files: FileSummary[];
  selectedId: number | null;
  checkedIds: number[];
  pendingFileDeletes: Record<number, PendingDeleteEntry>;
  allSelected: boolean;
  someSelected: boolean;
  onToggleSelectAll: () => void;
  onSelect: (fileId: number) => void;
  onOpen: (fileId: number) => void;
  onToggleChecked: (fileId: number) => void;
  onTrash: (fileId: number) => void;
  onUndoDelete: (fileId: number) => void;
  onContextMenu: (file: FileSummary, x: number, y: number) => void;
  onDragStart: (file: FileSummary, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  topPadding: number;
  bottomPadding: number;
}

export function LibraryFileTable({
  containerRef,
  files,
  selectedId,
  checkedIds,
  pendingFileDeletes,
  allSelected,
  someSelected,
  onToggleSelectAll,
  onSelect,
  onOpen,
  onToggleChecked,
  onTrash,
  onUndoDelete,
  onContextMenu,
  onDragStart,
  onDragEnd,
  topPadding,
  bottomPadding,
}: LibraryFileTableProps) {
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const pendingDeleteRows = files.flatMap((file) => {
    const entry = pendingFileDeletes[file.id];
    return entry ? [{ file, entry }] : [];
  });

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [allSelected, someSelected]);

  return (
    <div className="table-shell" ref={containerRef}>
      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: 38 }}>
              <input
                ref={selectAllRef}
                type="checkbox"
                className="select-all-checkbox"
                checked={allSelected}
                onChange={onToggleSelectAll}
                aria-label={allSelected ? "Deselect all visible files" : "Select all visible files"}
                disabled={files.length === 0}
              />
            </th>
            <th>Name</th>
            <th>Type</th>
            <th>Folder</th>
            <th style={{ textAlign: "right" }}>Size</th>
            <th style={{ textAlign: "right" }}>Captured</th>
            <th style={{ width: 118, textAlign: "right" }} aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {topPadding > 0 && (
            <tr className="table-spacer-row" aria-hidden="true">
              <td colSpan={7} style={{ height: topPadding, padding: 0 }} />
            </tr>
          )}
          {files.map((file) => {
            const isSelected = selectedId === file.id;
            const isChecked = checkedIds.includes(file.id);
            const pendingDelete = pendingFileDeletes[file.id];
            const isDeleting = Boolean(pendingDelete && !pendingDelete.restoring);
            return (
              <tr
                key={file.id}
                data-file-row={file.id}
                draggable={!pendingDelete}
                onDragStart={(event) => onDragStart(file, event)}
                onDragEnd={onDragEnd}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onContextMenu(file, event.clientX, event.clientY);
                }}
                className={`file-row${isSelected ? " file-row--selected" : ""}${isChecked ? " file-row--checked" : ""}${isDeleting ? " file-row--deleting pending-delete-shake" : ""}`}
                onClick={() => {
                  if (!pendingDelete) onSelect(file.id);
                }}
                onDoubleClick={() => {
                  if (!pendingDelete) onOpen(file.id);
                }}
              >
                <td>
                  {!pendingDelete && (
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
                </td>
                <td>
                  <span className="file-row-name">
                    <span className="pending-delete-row-icon">
                      <KindBadge kind={file.file_type} size="sm" />
                    </span>
                    <span className={`truncate${isDeleting ? " file-row-dim" : ""}`}>{fileName(file.path)}</span>
                    {!isDeleting && file.favorite && (
                      <Heart size={12} fill="var(--risk)" stroke="var(--risk)" aria-label="Favorite" />
                    )}
                  </span>
                </td>
                <td className={isDeleting ? "file-row-dim" : undefined}>{kindLabel(file.file_type)}</td>
                <td className={`mono muted truncate${isDeleting ? " file-row-dim" : ""}`} style={{ maxWidth: 220 }}>{file.folder ?? "/"}</td>
                <td className={`tabular${isDeleting ? " file-row-dim" : ""}`} style={{ textAlign: "right" }}>{formatBytes(file.size_bytes)}</td>
                <td className={`tabular muted${isDeleting ? " file-row-dim" : ""}`} style={{ textAlign: "right" }}>
                  {formatShortDate(file.captured_at)}
                </td>
                <td style={{ textAlign: "right" }}>
                  <AnimatePresence mode="wait">
                    {isDeleting && pendingDelete ? (
                      <PendingDeleteOverlay
                        key="undo"
                        compact
                        entry={pendingDelete}
                        label={fileName(file.path)}
                        shakeCounter="row"
                        onUndo={() => onUndoDelete(file.id)}
                      />
                    ) : pendingDelete ? null : (
                      <Tooltip key="trash" content="Move to Trash">
                        <button
                          type="button"
                          className="row-delete-btn pressable"
                          aria-label={`Delete ${fileName(file.path)}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            onTrash(file.id);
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
          {bottomPadding > 0 && (
            <tr className="table-spacer-row" aria-hidden="true">
              <td colSpan={7} style={{ height: bottomPadding, padding: 0 }} />
            </tr>
          )}
        </tbody>
      </table>
      {pendingDeleteRows.map(({ file, entry }) => (
        <PendingDeleteMosaic
          key={`pending-mosaic-${file.id}`}
          entry={entry}
          sources={[file.thumbnail_url]}
          seed={file.content_hash ?? file.path}
          rowId={file.id}
          shellRef={containerRef}
          rightInset={118}
        />
      ))}
    </div>
  );
}
