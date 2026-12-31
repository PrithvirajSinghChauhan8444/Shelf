import { useCallback, useEffect, useRef, useState } from "react";

export const PENDING_DELETE_DURATION_MS = 6000;

export interface PendingDeleteEntry {
  kind: "file" | "folder";
  id: number | string;
  startedAt: number;
  durationMs: number;
}

interface UsePendingDeletesOptions {
  durationMs?: number;
  onCommitFile: (fileId: number) => void;
  onCommitFolder: (folderId: string) => void;
}

/**
 * Manages timed soft-delete grace windows for files and folders.
 * Allows instant cancellation (Undo) before the animation completes.
 */
export function usePendingDeletes({
  durationMs = PENDING_DELETE_DURATION_MS,
  onCommitFile,
  onCommitFolder,
}: UsePendingDeletesOptions) {
  const [pendingFiles, setPendingFiles] = useState<Record<number, PendingDeleteEntry>>({});
  const [pendingFolders, setPendingFolders] = useState<Record<string, PendingDeleteEntry>>({});

  const fileTimersRef = useRef<Map<number, number>>(new Map());
  const folderTimersRef = useRef<Map<string, number>>(new Map());
  const onCommitFileRef = useRef(onCommitFile);
  const onCommitFolderRef = useRef(onCommitFolder);

  onCommitFileRef.current = onCommitFile;
  onCommitFolderRef.current = onCommitFolder;

  useEffect(() => {
    const fileTimers = fileTimersRef.current;
    const folderTimers = folderTimersRef.current;
    return () => {
      fileTimers.forEach((timerId) => window.clearTimeout(timerId));
      fileTimers.clear();
      folderTimers.forEach((timerId) => window.clearTimeout(timerId));
      folderTimers.clear();
    };
  }, []);

  const scheduleFileDelete = useCallback(
    (fileId: number) => {
      if (fileTimersRef.current.has(fileId)) return;

      const entry: PendingDeleteEntry = {
        kind: "file",
        id: fileId,
        startedAt: Date.now(),
        durationMs,
      };
      setPendingFiles((prev) => ({ ...prev, [fileId]: entry }));

      const timerId = window.setTimeout(() => {
        fileTimersRef.current.delete(fileId);
        setPendingFiles((prev) => {
          if (!(fileId in prev)) return prev;
          const next = { ...prev };
          delete next[fileId];
          return next;
        });
        onCommitFileRef.current(fileId);
      }, durationMs);

      fileTimersRef.current.set(fileId, timerId);
    },
    [durationMs],
  );

  const undoFileDelete = useCallback((fileId: number) => {
    const timerId = fileTimersRef.current.get(fileId);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      fileTimersRef.current.delete(fileId);
    }
    setPendingFiles((prev) => {
      if (!(fileId in prev)) return prev;
      const next = { ...prev };
      delete next[fileId];
      return next;
    });
  }, []);

  const scheduleFolderDelete = useCallback(
    (folderId: string) => {
      if (folderTimersRef.current.has(folderId)) return;

      const entry: PendingDeleteEntry = {
        kind: "folder",
        id: folderId,
        startedAt: Date.now(),
        durationMs,
      };
      setPendingFolders((prev) => ({ ...prev, [folderId]: entry }));

      const timerId = window.setTimeout(() => {
        folderTimersRef.current.delete(folderId);
        setPendingFolders((prev) => {
          if (!(folderId in prev)) return prev;
          const next = { ...prev };
          delete next[folderId];
          return next;
        });
        onCommitFolderRef.current(folderId);
      }, durationMs);

      folderTimersRef.current.set(folderId, timerId);
    },
    [durationMs],
  );

  const undoFolderDelete = useCallback((folderId: string) => {
    const timerId = folderTimersRef.current.get(folderId);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      folderTimersRef.current.delete(folderId);
    }
    setPendingFolders((prev) => {
      if (!(folderId in prev)) return prev;
      const next = { ...prev };
      delete next[folderId];
      return next;
    });
  }, []);

  return {
    pendingFiles,
    pendingFolders,
    scheduleFileDelete,
    undoFileDelete,
    scheduleFolderDelete,
    undoFolderDelete,
  };
}
