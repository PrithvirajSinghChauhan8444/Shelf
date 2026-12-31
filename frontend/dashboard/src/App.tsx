import { Menu } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AgentDock } from "./components/shell/AgentDock";
import { CommandPalette } from "./components/shell/CommandPalette";
import { LeftRail } from "./components/shell/LeftRail";
import { buildNavPreviews } from "./components/shell/navPreviewData";
import { PinnedSessionsPanel } from "./components/shell/PinnedSessionsPanel";
import { PreviewDialog } from "./components/shell/PreviewDialog";
import type { ConnectionState } from "./components/ui/StatusBadge";
import { ChatView } from "./components/views/ChatView";
import { CurationView } from "./components/views/CurationView";
import { LibraryView } from "./components/views/LibraryView";
import { SearchView } from "./components/views/SearchView";
import { SettingsView } from "./components/views/SettingsView";
import { SmartLinksView } from "./components/views/SmartLinksView";
import { TimelineView } from "./components/views/TimelineView";
import { TrashView } from "./components/views/TrashView";
import {
  fetchFile,
  fetchFiles,
  fetchStatus,
  regenerateThumbnail,
  reprocessPath,
  searchFiles,
} from "./lib/api";
import {
  DEFAULT_FILE_TYPES,
  folderDisplayName,
  readSavedMonitoringConfig,
  readSavedPreviewFolders,
  saveMonitoringConfig,
  savePreviewFolders,
  updateFolderById,
} from "./lib/folderMonitoring";
import type { NewWatchedFolderInput } from "./components/settings/WatchedFoldersSection";
import { fileName } from "./lib/format";
import {
  captureMorphRect,
  computeMorphProgress,
  PINNED_SESSIONS_REVEAL_PROGRESS,
  prefersReducedMotion,
  SPRING_MORPH,
  SPRING_SMOOTH,
  type MorphRect,
} from "./lib/motion";
import {
  buildPreviewDetailsMap,
  PREVIEW_DUPLICATES,
  PREVIEW_FILES,
  PREVIEW_FOLDERS,
  PREVIEW_INSIGHTS,
  PREVIEW_JOBS,
  PREVIEW_SMART_EDGES,
  PREVIEW_SMART_NODES,
  PREVIEW_TAGS,
  PREVIEW_TRASH,
} from "./lib/previewLibrary";
import {
  applyThemePreference,
  readThemePreference,
  transitionThemePreference,
} from "./lib/theme";
import {
  readBackdropScene,
  saveBackdropScene,
} from "./components/chat/asciiScenes/asciiSceneTypes";
import { useAgentChat } from "./lib/useAgentChat";
import { PENDING_DELETE_DURATION_MS, usePendingDeletes } from "./lib/usePendingDeletes";
import { useWorkspace, type NavigateOptions } from "./state/WorkspaceContext";
import type {
  DataSourceMode,
  FileDetails,
  FileSummary,
  HomeBackdropScene,
  MonitoringConfig,
  NavRoute,
  ProcessingEngine,
  SearchMode,
  SearchResult,
  ServiceStatus,
  ThemePreference,
  TrashRecord,
  WatchedFolder,
} from "./types";

export default function App() {
  const {
    route,
    chatSessionId,
    lastNavigationSource,
    navigationSeq,
    navigate: navigateWorkspace,
    openChatSession,
    syncChatSessionInUrl,
  } = useWorkspace();
  const [themePref, setThemePref] = useState<ThemePreference>(() => readThemePreference());
  const [backdropScene, setBackdropScene] = useState<HomeBackdropScene>(() => readBackdropScene());
  const [routeMorph, setRouteMorph] = useState<{
    id: number;
    route: NavRoute;
    fromRect: MorphRect;
    toRect: MorphRect;
  } | null>(null);
  const routeMorphSeqRef = useRef(0);
  const [dataSource, setDataSource] = useState<DataSourceMode>("preview");
  const stageRef = useRef<HTMLElement>(null);

  // Live API state
  const [apiConnection, setApiConnection] = useState<ConnectionState>("connecting");
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [liveFiles, setLiveFiles] = useState<FileSummary[]>([]);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Interactive preview library state (mutated cleanly on client actions)
  const [previewDetails, setPreviewDetails] = useState<Record<number, FileDetails>>(() =>
    buildPreviewDetailsMap(),
  );
  const [previewFolders, setPreviewFolders] = useState<WatchedFolder[]>(() =>
    readSavedPreviewFolders(PREVIEW_FOLDERS),
  );
  const [liveFolders, setLiveFolders] = useState<WatchedFolder[]>([]);
  const [monitoringConfig, setMonitoringConfig] = useState<MonitoringConfig>(() =>
    readSavedMonitoringConfig(),
  );
  const [trashItems, setTrashItems] = useState<TrashRecord[]>(PREVIEW_TRASH);

  // Navigation & selection
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(PREVIEW_FILES[0].id);
  const [previewDialogId, setPreviewDialogId] = useState<number | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("hybrid");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [searchAnswer, setSearchAnswer] = useState<string | undefined>(undefined);
  const [searchCitations, setSearchCitations] = useState<number[]>([]);

  // Collapsible folders rail, pinned chat sessions & drawers
  const [leftExpanded, setLeftExpanded] = useState(false);
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sessionsPinned, setSessionsPinned] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem("shelf_sessions_pinned_v1") === "true";
    } catch {
      return false;
    }
  });
  const [chatPinnedReady, setChatPinnedReady] = useState(true);
  const [pinnedMorphOrigin, setPinnedMorphOrigin] = useState<MorphRect | null>(null);
  const chatPinnedReadyRef = useRef(true);
  const desktopChatBtnRef = useRef<HTMLButtonElement | null>(null);

  const revealPinnedSessions = useCallback(() => {
    if (chatPinnedReadyRef.current) return;
    chatPinnedReadyRef.current = true;
    setChatPinnedReady(true);
  }, []);

  const toggleSessionsPinned = useCallback((fromMorphRect?: MorphRect | null) => {
    setSessionsPinned((prev) => {
      const next = !prev;
      setPinnedMorphOrigin(next ? fromMorphRect ?? null : null);
      try {
        window.localStorage.setItem("shelf_sessions_pinned_v1", String(next));
      } catch {
        // Ignore storage errors in restricted browsing contexts.
      }
      return next;
    });
  }, []);

  // Details fetch state for Live mode
  const [liveSelectedDetails, setLiveSelectedDetails] = useState<FileDetails | null>(null);

  // Settings & Toast
  const [engine, setEngine] = useState<ProcessingEngine>("local_llm");
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ message, undo });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), undo ? 4800 : 2600);
  }, []);

  // Keep theme preference synchronized with system changes when set to Auto
  useEffect(() => {
    applyThemePreference(themePref);
    if (themePref !== "system" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const listener = () => transitionThemePreference("system", () => setThemePref("system"));
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [themePref]);

  const handleThemeChange = useCallback((nextPref: ThemePreference) => {
    transitionThemePreference(nextPref, () => setThemePref(nextPref));
  }, []);

  const handleBackdropSceneChange = useCallback((nextScene: HomeBackdropScene) => {
    setBackdropScene(nextScene);
    saveBackdropScene(nextScene);
  }, []);

  // Probe live Go orchestration API honestly
  useEffect(() => {
    let cancelled = false;
    fetchStatus()
      .then((nextStatus) => {
        if (cancelled) return;
        setStatus(nextStatus);
        setApiConnection("online");
      })
      .catch(() => {
        if (cancelled) return;
        setApiConnection("offline");
      });

    fetchFiles()
      .then((res) => {
        if (cancelled) return;
        setLiveFiles(res.files);
        if (res.files.length > 0) {
          setDataSource("live");
          setSelectedId(res.files[0].id);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setLiveError(reason instanceof Error ? reason.message : "Orchestration API is unreachable");
        }
      })
      .finally(() => {
        if (!cancelled) setLiveLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch file details when in Live mode
  useEffect(() => {
    if (dataSource !== "live" || selectedId === null) {
      setLiveSelectedDetails(null);
      return;
    }
    let cancelled = false;
    fetchFile(selectedId)
      .then((res) => {
        if (!cancelled) setLiveSelectedDetails(res.file);
      })
      .catch(() => {
        if (!cancelled) setLiveSelectedDetails(null);
      });
    return () => {
      cancelled = true;
    };
  }, [dataSource, selectedId]);

  const previewFiles = useMemo(() => Object.values(previewDetails), [previewDetails]);
  const activeFiles: FileSummary[] = dataSource === "live" ? liveFiles : previewFiles;
  const activeFolders = dataSource === "live" ? liveFolders : previewFolders;
  const activeTags = dataSource === "live" ? [] : PREVIEW_TAGS;
  const activeConnection: ConnectionState = dataSource === "preview" ? "preview" : apiConnection;

  useEffect(() => {
    savePreviewFolders(previewFolders);
  }, [previewFolders]);

  useEffect(() => {
    saveMonitoringConfig(monitoringConfig);
  }, [monitoringConfig]);

  const handleChatSessionCreated = useCallback(
    (sessionId: string, routeContext?: NavRoute) => {
      if (routeContext === "chat") {
        openChatSession(sessionId);
      }
    },
    [openChatSession],
  );

  const agentChat = useAgentChat({
    dataSource,
    files: activeFiles,
    detailsMap: previewDetails,
    defaultMode: searchMode,
    initialSessionId: route === "chat" ? chatSessionId : null,
    onSessionCreated: handleChatSessionCreated,
    onNotify: (msg) => showToast(msg),
  });

  const handleDeleteChatSession = useCallback(
    (sessionId: string) => {
      const outcome = agentChat.deleteSession(sessionId);
      if (route === "chat" && outcome.removedWasActive) {
        syncChatSessionInUrl(outcome.nextActiveSessionId, { replace: true });
      }
      showToast("Session removed", () => {
        const restoredId = agentChat.undoDeleteSession();
        if (route === "chat" && restoredId) {
          syncChatSessionInUrl(restoredId, { replace: true });
        }
        setToast(null);
      });
    },
    [agentChat, route, showToast, syncChatSessionInUrl],
  );

  // Sync local UI and active chat session on initial deep link and browser Back/Forward.
  const lastHandledSeqRef = useRef(-1);
  useEffect(() => {
    if (lastHandledSeqRef.current === navigationSeq) return;
    lastHandledSeqRef.current = navigationSeq;

    if (lastNavigationSource === "popstate") {
      setRouteMorph(null);
      setLeftDrawerOpen(false);
    }

    if (route === "chat") {
      if (lastNavigationSource === "popstate") {
        chatPinnedReadyRef.current = true;
        setChatPinnedReady(true);
        setPinnedMorphOrigin(null);
      }
      if (lastNavigationSource === "initial" || lastNavigationSource === "popstate") {
        if (chatSessionId) {
          const exists = agentChat.sessions.some((item) => item.id === chatSessionId);
          if (exists) {
            agentChat.selectSession(chatSessionId);
          } else {
            agentChat.openHome();
            syncChatSessionInUrl(null, { replace: true });
            showToast("Chat session not found — opened Chat home");
          }
        } else {
          agentChat.openHome();
        }
      }
      agentChat.setDockOpen(false);
    } else if (lastNavigationSource === "popstate") {
      chatPinnedReadyRef.current = false;
      setChatPinnedReady(false);
      setPinnedMorphOrigin(null);
    }
  }, [
    agentChat,
    chatSessionId,
    lastNavigationSource,
    navigationSeq,
    route,
    showToast,
    syncChatSessionInUrl,
  ]);

  const focusedChatFile = useMemo(
    () =>
      agentChat.focusedFileId !== null
        ? activeFiles.find((file) => file.id === agentChat.focusedFileId) ?? null
        : null,
    [activeFiles, agentChat.focusedFileId],
  );

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+J for Agent, [)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        if (route === "chat") {
          setCommandOpen(false);
        } else {
          agentChat.setDockOpen((open) => !open);
        }
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "[") {
        setLeftExpanded((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [agentChat, route]);
  const connectionDetail =
    dataSource === "preview"
      ? apiConnection === "online"
        ? "Preview mode active (live API available)"
        : "Showing interactive preview library (API offline)"
      : status
        ? `Go orchestration · phase ${status.phase} · ${status.status}`
        : "Orchestration API unreachable";

  const dialogDetails: FileDetails | null =
    previewDialogId !== null
      ? dataSource === "live"
        ? liveSelectedDetails?.id === previewDialogId
          ? liveSelectedDetails
          : null
        : previewDetails[previewDialogId] ?? null
      : null;

  const runSearch = useCallback(
    async (explicitQuery?: string) => {
      const q = (explicitQuery ?? searchQuery).trim();
      if (!q) {
        setSearchResults(null);
        setSearchAnswer(undefined);
        setSearchCitations([]);
        return;
      }

      if (dataSource === "live") {
        setSearching(true);
        try {
          const response = await searchFiles(q, 20, searchMode);
          setSearchResults(response.results);
          setSearchAnswer(response.answer);
          setSearchCitations(response.citations ?? []);
        } catch (reason: unknown) {
          setSearchResults([]);
          setSearchAnswer(undefined);
          showToast(reason instanceof Error ? reason.message : "Search request failed");
        } finally {
          setSearching(false);
        }
        return;
      }

      // Deterministic local preview search across content, tags, metadata, and paths
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      const scored = previewFiles
        .map((file) => {
          const hay = [
            file.path,
            file.snippet ?? "",
            file.ai_summary ?? "",
            file.tags.join(" "),
            Object.values(file.metadata).join(" "),
          ]
            .join(" ")
            .toLowerCase();
          let hits = 0;
          for (const term of terms) {
            if (hay.includes(term)) hits += 1;
          }
          if (hits === 0) return null;
          const score = Math.min(0.98, 0.62 + (hits / terms.length) * 0.34);
          return {
            file_id: file.id,
            path: file.path,
            file_type: file.file_type,
            score,
            snippet: file.snippet ?? file.ai_summary ?? file.path,
            matched_field: (file.path.toLowerCase().includes(terms[0]) ? "name" : searchMode === "semantic" ? "semantic" : "content") as SearchResult["matched_field"],
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => b.score - a.score);

      setSearchResults(scored);
      if (scored.length > 0) {
        const citedIds = scored.slice(0, 3).map((item) => item.file_id);
        setSearchCitations(citedIds);
        setSearchAnswer(
          `Found ${scored.length} matching ${scored.length === 1 ? "item" : "items"} across your watched folders for “${q}”. Top matches include ${citedIds
            .map((id) => fileName(previewDetails[id]?.path ?? ""))
            .filter(Boolean)
            .join(", ")}.`,
        );
      } else {
        setSearchCitations([]);
        setSearchAnswer(undefined);
      }
    },
    [dataSource, previewDetails, previewFiles, searchMode, searchQuery, showToast],
  );

  // Actions
  const handleToggleFavorite = (fileId: number) => {
    if (dataSource === "live") {
      showToast("Favorite persistence arrives with SQLite write API");
      return;
    }
    setPreviewDetails((prev) => {
      const target = prev[fileId];
      if (!target) return prev;
      return { ...prev, [fileId]: { ...target, favorite: !target.favorite } };
    });
  };

  const handleAddTag = (fileId: number, tag: string) => {
    if (dataSource === "live") {
      showToast("Tag editing arrives with SQLite write API");
      return;
    }
    setPreviewDetails((prev) => {
      const target = prev[fileId];
      if (!target || target.tags.includes(tag)) return prev;
      return {
        ...prev,
        [fileId]: {
          ...target,
          tags: [...target.tags, tag],
          tag_sources: { ...(target.tag_sources ?? {}), [tag]: "manual" },
        },
      };
    });
    showToast(`Added tag #${tag}`);
  };

  const handleRemoveTag = (fileId: number, tag: string) => {
    if (dataSource === "live") return;
    setPreviewDetails((prev) => {
      const target = prev[fileId];
      if (!target) return prev;
      return {
        ...prev,
        [fileId]: { ...target, tags: target.tags.filter((t) => t !== tag) },
      };
    });
  };

  const handleUpdateNotes = (fileId: number, notes: string) => {
    if (dataSource === "live") return;
    setPreviewDetails((prev) => {
      const target = prev[fileId];
      if (!target) return prev;
      return { ...prev, [fileId]: { ...target, notes } };
    });
  };

  const commitTrashFile = useCallback(
    (fileId: number) => {
      const target = previewDetails[fileId];
      if (!target) return;
      setPreviewDetails((prev) => {
        const next = { ...prev };
        delete next[fileId];
        return next;
      });
      setTrashItems((prev) => [
        {
          file_id: target.id,
          name: fileName(target.path),
          original_path: target.path,
          file_type: target.file_type,
          size_bytes: target.size_bytes,
          trashed_at: new Date().toISOString(),
          restore_after: new Date(Date.now() + 30 * 86400_000).toISOString(),
          days_left: 30,
          thumbnail_url: target.thumbnail_url,
        },
        ...prev,
      ]);
      if (selectedId === fileId) setSelectedId(null);
      if (previewDialogId === fileId) setPreviewDialogId(null);
    },
    [previewDetails, previewDialogId, selectedId],
  );

  const commitTrashFolder = useCallback(
    (folderId: string) => {
      const folder = previewFolders.find((item) => item.id === folderId);
      if (!folder) return;
      setPreviewFolders((prev) => prev.filter((item) => item.id !== folderId));
      const matchingFiles = Object.values(previewDetails).filter((file) =>
        file.path.startsWith(folder.path),
      );
      if (matchingFiles.length > 0) {
        setPreviewDetails((prev) => {
          const next = { ...prev };
          for (const file of matchingFiles) {
            delete next[file.id];
          }
          return next;
        });
        setTrashItems((prev) => [
          ...matchingFiles.map((target) => ({
            file_id: target.id,
            name: fileName(target.path),
            original_path: target.path,
            file_type: target.file_type,
            size_bytes: target.size_bytes,
            trashed_at: new Date().toISOString(),
            restore_after: new Date(Date.now() + 30 * 86400_000).toISOString(),
            days_left: 30,
            thumbnail_url: target.thumbnail_url,
          })),
          ...prev,
        ]);
      }
      if (selectedFolder === folder.path) setSelectedFolder(null);
    },
    [previewDetails, previewFolders, selectedFolder],
  );

  const {
    pendingFiles: pendingFileDeletes,
    pendingFolders: pendingFolderDeletes,
    scheduleFileDelete,
    undoFileDelete,
    scheduleFolderDelete,
    undoFolderDelete,
  } = usePendingDeletes({
    durationMs: PENDING_DELETE_DURATION_MS,
    onCommitFile: commitTrashFile,
    onCommitFolder: commitTrashFolder,
  });

  const handleTrashFile = (fileId: number) => {
    if (dataSource === "live") {
      showToast("Trash recovery arrives with Phase 2 API");
      return;
    }
    if (!previewDetails[fileId]) return;
    scheduleFileDelete(fileId);
  };

  const handleTrashFolder = (folderId: string) => {
    if (dataSource === "live") {
      showToast("Folder Trash arrives with Phase 2 API");
      return;
    }
    if (!previewFolders.some((item) => item.id === folderId)) return;
    scheduleFolderDelete(folderId);
  };

  const handleRestoreTrash = (fileId: number) => {
    const item = trashItems.find((row) => row.file_id === fileId);
    if (!item) return;
    setTrashItems((prev) => prev.filter((row) => row.file_id !== fileId));
    setPreviewDetails((prev) => ({
      ...prev,
      [item.file_id]: {
        id: item.file_id,
        path: item.original_path,
        content_hash: "restored00000000000000000000000000000000000000000000000000000000",
        file_type: item.file_type,
        size_bytes: item.size_bytes,
        thumbnail_url: item.thumbnail_url,
        captured_at: item.trashed_at,
        status: "active",
        metadata: { restored_from_trash: "true" },
        tags: [],
        favorite: false,
        privacy: "local",
        indexed: true,
      },
    }));
    showToast(`Restored ${item.name}`);
  };

  const handlePurgeTrash = (fileId: number) => {
    const item = trashItems.find((row) => row.file_id === fileId);
    setTrashItems((prev) => prev.filter((row) => row.file_id !== fileId));
    if (item) showToast(`Permanently removed ${item.name}`);
  };

  const handleRegenerateThumbnail = async (fileId: number) => {
    if (dataSource === "preview") {
      showToast(`Thumbnail regeneration queued (thumb-${fileId}-preview)`);
      return;
    }
    try {
      const response = await regenerateThumbnail(fileId);
      showToast(`Queued ${response.job_id}`);
    } catch (reason: unknown) {
      showToast(reason instanceof Error ? reason.message : "Regeneration failed");
    }
  };

  const handleAskAboutFile = (fileId: number) => {
    const target = activeFiles.find((file) => file.id === fileId);
    const label = target ? fileName(target.path) : `file ${fileId}`;
    setPreviewDialogId(null);
    agentChat.setFocusedFileId(fileId);
    if (route !== "chat") {
      agentChat.setDockOpen(true);
    }
    void agentChat.sendMessage(`Summarize ${label} and show related items.`, {
      routeContext: route,
      focusedFileId: fileId,
    });
  };

  const handleExportManifest = () => {
    const blob = new Blob(
      [JSON.stringify({ exported_at: new Date().toISOString(), files: activeFiles }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "shelf-library-manifest.json";
    anchor.click();
    URL.revokeObjectURL(url);
    showToast("Exported shelf-library-manifest.json");
  };

  const setActiveFoldersState = useCallback(
    (updater: (prev: WatchedFolder[]) => WatchedFolder[]) => {
      if (dataSource === "live") {
        setLiveFolders(updater);
      } else {
        setPreviewFolders(updater);
      }
    },
    [dataSource],
  );

  const handleAddWatchedFolder = useCallback(
    (input: NewWatchedFolderInput) => {
      const nextFolder: WatchedFolder = {
        id: `f-user-${Date.now()}`,
        name: folderDisplayName(input.path),
        path: input.path,
        file_count: 0,
        size_bytes: 0,
        privacy: input.privacy,
        watching: true,
        last_scan: "Pending scan",
        recursive: input.recursive,
        file_types: DEFAULT_FILE_TYPES,
        ignore_patterns: [],
        source: "user",
      };
      setActiveFoldersState((prev) => [...prev, nextFolder]);
      showToast(
        dataSource === "live"
          ? `Added ${nextFolder.path} (local UI draft until API endpoint ships)`
          : `Now monitoring ${nextFolder.path}`,
      );
    },
    [dataSource, setActiveFoldersState, showToast],
  );

  const handleUpdateWatchedFolder = useCallback(
    (folderId: string, patch: Partial<WatchedFolder>) => {
      setActiveFoldersState((prev) =>
        updateFolderById(prev, folderId, (folder) => ({ ...folder, ...patch })),
      );
    },
    [setActiveFoldersState],
  );

  const handleRemoveWatchedFolder = useCallback(
    (folderId: string) => {
      const list = dataSource === "live" ? liveFolders : previewFolders;
      const targetIndex = list.findIndex((item) => item.id === folderId);
      const target = targetIndex >= 0 ? list[targetIndex] : null;
      if (!target) return;
      setActiveFoldersState((prev) => prev.filter((item) => item.id !== folderId));
      if (selectedFolder === target.path) setSelectedFolder(null);
      showToast(`Stopped monitoring ${target.path}`, () => {
        setActiveFoldersState((prev) => {
          if (prev.some((item) => item.id === target.id)) return prev;
          const next = [...prev];
          next.splice(Math.min(targetIndex, next.length), 0, target);
          return next;
        });
        setToast(null);
      });
    },
    [dataSource, liveFolders, previewFolders, selectedFolder, setActiveFoldersState, showToast],
  );

  const handleRescanFolder = useCallback(
    (folderId: string) => {
      const list = dataSource === "live" ? liveFolders : previewFolders;
      const target = list.find((item) => item.id === folderId);
      if (!target) return;

      handleUpdateWatchedFolder(folderId, { scanning: true });

      if (dataSource === "live") {
        reprocessPath(target.path)
          .then((res) => {
            handleUpdateWatchedFolder(folderId, { scanning: false, last_scan: "Queued" });
            showToast(`Rescan queued (${res.job_id})`);
          })
          .catch((reason: unknown) => {
            handleUpdateWatchedFolder(folderId, { scanning: false });
            showToast(reason instanceof Error ? reason.message : "Rescan endpoint unavailable");
          });
        return;
      }

      window.setTimeout(() => {
        handleUpdateWatchedFolder(folderId, { scanning: false, last_scan: "Just now" });
        showToast(`Rescanned ${target.path}`);
      }, 650);
    },
    [dataSource, handleUpdateWatchedFolder, liveFolders, previewFolders, showToast],
  );

  const handleRescanAllFolders = useCallback(() => {
    const list = dataSource === "live" ? liveFolders : previewFolders;
    if (list.length === 0) return;
    setActiveFoldersState((prev) => prev.map((folder) => ({ ...folder, scanning: true })));

    if (dataSource === "live") {
      void Promise.allSettled(list.map((folder) => reprocessPath(folder.path))).then((results) => {
        const succeeded = results.filter((item) => item.status === "fulfilled").length;
        setActiveFoldersState((prev) =>
          prev.map((folder) => ({
            ...folder,
            scanning: false,
            last_scan: succeeded > 0 ? "Queued" : folder.last_scan,
          })),
        );
        showToast(
          succeeded > 0
            ? `Queued rescan for ${succeeded}/${list.length} folders`
            : "Rescan endpoint unavailable on orchestration API",
        );
      });
      return;
    }

    window.setTimeout(() => {
      setActiveFoldersState((prev) =>
        prev.map((folder) => ({ ...folder, scanning: false, last_scan: "Just now" })),
      );
      showToast(`Rescanned ${list.length} watched folders`);
    }, 750);
  }, [dataSource, liveFolders, previewFolders, setActiveFoldersState, showToast]);

  const handleUpdateMonitoringConfig = useCallback((patch: Partial<MonitoringConfig>) => {
    setMonitoringConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const indexedCount = activeFiles.filter((file) => file.indexed !== false).length;

  const navPreviews = useMemo(
    () =>
      buildNavPreviews({
        files: activeFiles,
        folders: activeFolders,
        tags: activeTags,
        searchQuery,
        searchMode,
        searchResults,
        nodes: dataSource === "live" ? [] : PREVIEW_SMART_NODES,
        edges: dataSource === "live" ? [] : PREVIEW_SMART_EDGES,
        duplicates: dataSource === "live" ? [] : PREVIEW_DUPLICATES,
        jobs: dataSource === "live" ? [] : PREVIEW_JOBS,
        insights: dataSource === "live" ? [] : PREVIEW_INSIGHTS,
        trashItems: dataSource === "live" ? [] : trashItems,
        chatSessions: agentChat.sessions,
        themePref,
        engine,
        dataSource,
      }),
    [
      activeFiles,
      activeFolders,
      activeTags,
      agentChat.sessions,
      dataSource,
      engine,
      searchMode,
      searchQuery,
      searchResults,
      themePref,
      trashItems,
    ],
  );

  const navigateTo = useCallback(
    (next: NavRoute, fromMorphRect?: MorphRect | null, options?: NavigateOptions) => {
      const reduced = prefersReducedMotion();
      const stageEl = stageRef.current;
      const baseRect = fromMorphRect ? captureMorphRect(stageEl, 0) : null;
      const toRect = baseRect && stageEl
        ? {
            ...baseRect,
            width: stageEl.clientWidth > 0 ? stageEl.clientWidth : baseRect.width,
            height: stageEl.clientHeight > 0 ? stageEl.clientHeight : baseRect.height,
          }
        : baseRect;
      if (fromMorphRect && toRect && !reduced) {
        routeMorphSeqRef.current += 1;
        setRouteMorph({
          id: routeMorphSeqRef.current,
          route: next,
          fromRect: fromMorphRect,
          toRect,
        });
      } else {
        setRouteMorph(null);
      }

      if (next === "chat") {
        // Keep the pinned panel open when already on Chat (e.g. clicking New or a session).
        if (route !== "chat") {
          setPinnedMorphOrigin(null);
          const readyImmediately = reduced;
          chatPinnedReadyRef.current = readyImmediately;
          setChatPinnedReady(readyImmediately);
        }
        agentChat.setDockOpen(false);
      } else {
        chatPinnedReadyRef.current = false;
        setChatPinnedReady(false);
        setPinnedMorphOrigin(null);
      }

      navigateWorkspace(next, options);
    },
    [agentChat, navigateWorkspace, route],
  );

  useEffect(() => {
    if (!routeMorph) return;
    const timer = window.setTimeout(() => {
      if (routeMorph.route === "chat") {
        revealPinnedSessions();
      }
      setRouteMorph((curr) => (curr?.id === routeMorph.id ? null : curr));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [revealPinnedSessions, routeMorph]);

  useEffect(() => {
    if (route !== "chat" || chatPinnedReady) return;
    // Fallback so the pinned panel still reveals if animation frames are throttled.
    const fallbackMs = routeMorph?.route === "chat" ? 760 : 420;
    const timer = window.setTimeout(revealPinnedSessions, fallbackMs);
    return () => window.clearTimeout(timer);
  }, [chatPinnedReady, revealPinnedSessions, route, routeMorph]);

  const makeRail = (expandedState: boolean, enableHoverPeek = true) => (
    <LeftRail
      route={route}
      expanded={expandedState}
      onToggleExpanded={() => setLeftExpanded((prev) => !prev)}
      onNavigate={(next, fromMorphRect) => {
        navigateTo(next, fromMorphRect);
        setLeftDrawerOpen(false);
      }}
      onOpenCommand={() => {
        setLeftDrawerOpen(false);
        setCommandOpen(true);
      }}
      folders={activeFolders}
      tags={activeTags}
      selectedFolder={selectedFolder}
      selectedTag={selectedTag}
      onSelectFolder={(path) => {
        setSelectedFolder(path);
        setLeftDrawerOpen(false);
      }}
      onSelectTag={(tag) => {
        setSelectedTag(tag);
        setLeftDrawerOpen(false);
      }}
      counts={{
        library: activeFiles.length,
        curation: dataSource === "live" ? 0 : PREVIEW_DUPLICATES.length,
        trash: dataSource === "live" ? 0 : trashItems.length,
        links: dataSource === "live" ? 0 : PREVIEW_SMART_NODES.length,
        indexed: indexedCount,
      }}
      connection={activeConnection}
      connectionDetail={connectionDetail}
      themePref={themePref}
      onThemeChange={handleThemeChange}
      dataSource={dataSource}
      onDataSourceChange={(mode) => {
        setDataSource(mode);
        setSearchResults(null);
        setSearchAnswer(undefined);
        setSelectedId(mode === "preview" ? PREVIEW_FILES[0].id : liveFiles[0]?.id ?? null);
      }}
      navPreviews={navPreviews}
      chatSessions={agentChat.sessions}
      activeChatSessionId={agentChat.activeSession?.id ?? null}
      sessionsPinned={sessionsPinned}
      onToggleSessionsPinned={toggleSessionsPinned}
      onSelectChatSession={(sessionId, fromMorphRect) => {
        agentChat.setFocusedFileId(null);
        if (sessionId) agentChat.selectSession(sessionId);
        navigateTo("chat", fromMorphRect, { chatSessionId: sessionId || null });
        setLeftDrawerOpen(false);
      }}
      onCreateNewChat={(fromMorphRect) => {
        agentChat.openHome();
        navigateTo("chat", fromMorphRect, { chatSessionId: null });
        setLeftDrawerOpen(false);
      }}
      onTogglePinChatSession={agentChat.togglePinSession}
      onDeleteChatSession={handleDeleteChatSession}
      chatAnchorRef={enableHoverPeek ? desktopChatBtnRef : undefined}
      enableHoverPeek={enableHoverPeek}
    />
  );

  const isRouteMorphing = routeMorph !== null && routeMorph.route === route;
  const isFlushRoute = route === "links" || route === "timeline" || route === "chat";
  const isSequentialMorphRoute = route === "library" || route === "timeline";
  const showPinnedSessions = sessionsPinned && route === "chat" && chatPinnedReady;

  return (
    <div className="workspace-outer">
      <div
        className={`workspace-shell${showPinnedSessions ? " workspace-shell--sessions-pinned" : ""}`}
      >
        <div className="desktop-rail">
          {makeRail(leftExpanded, true)}
        </div>

        <PinnedSessionsPanel
          open={showPinnedSessions}
          anchorRef={desktopChatBtnRef}
          originOverride={pinnedMorphOrigin}
          sessions={agentChat.sessions}
          activeSessionId={agentChat.activeSession?.id ?? null}
          onTogglePinned={() => toggleSessionsPinned()}
          onSelectSession={(sessionId) => {
            agentChat.setFocusedFileId(null);
            agentChat.selectSession(sessionId);
            openChatSession(sessionId);
          }}
          onCreateSession={() => {
            agentChat.openHome();
            openChatSession(null);
          }}
          onTogglePinSession={agentChat.togglePinSession}
          onDeleteSession={handleDeleteChatSession}
        />

        <div className="center-column">
          {/* Mobile-only compact menu button (desktop has zero top navbar!) */}
          <button
            type="button"
            className="btn btn--icon btn--sm mobile-menu-fab pressable"
            aria-label="Open navigation"
            onClick={() => setLeftDrawerOpen(true)}
          >
            <Menu size={16} />
          </button>

          <main
            ref={stageRef}
            className={
              route === "links"
                ? "stage-scroll stage-scroll--canvas"
                : route === "timeline" || route === "chat"
                  ? "stage-scroll stage-scroll--locked"
                  : "stage-scroll shelf-scroll"
            }
          >
            <motion.div
              key={route}
              className={
                isRouteMorphing
                  ? `route-morph-frame ${
                      isSequentialMorphRoute
                        ? "route-morph-frame--flush route-morph-seq"
                        : isFlushRoute
                          ? "route-morph-frame--flush"
                          : "route-morph-frame--padded"
                    }`
                  : undefined
              }
              initial={
                isRouteMorphing
                  ? {
                      left: routeMorph.fromRect.left,
                      top: routeMorph.fromRect.top,
                      width: routeMorph.fromRect.width,
                      height: routeMorph.fromRect.height,
                      borderRadius: routeMorph.fromRect.borderRadius,
                      opacity: 1,
                    }
                  : { opacity: 0, y: 6 }
              }
              animate={
                isRouteMorphing
                  ? {
                      left: routeMorph.toRect.left,
                      top: routeMorph.toRect.top,
                      width: routeMorph.toRect.width,
                      height: routeMorph.toRect.height,
                      borderRadius: 0,
                      opacity: 1,
                    }
                  : { opacity: 1, y: 0 }
              }
              transition={isRouteMorphing ? SPRING_MORPH : SPRING_SMOOTH}
              onUpdate={(latest) => {
                if (route !== "chat" || chatPinnedReadyRef.current) return;
                if (isRouteMorphing) {
                  if (
                    computeMorphProgress(latest, routeMorph.fromRect, routeMorph.toRect) >=
                    PINNED_SESSIONS_REVEAL_PROGRESS
                  ) {
                    revealPinnedSessions();
                  }
                  return;
                }
                const opacity = typeof latest.opacity === "number" ? latest.opacity : Number.parseFloat(String(latest.opacity));
                if (Number.isFinite(opacity) && opacity >= PINNED_SESSIONS_REVEAL_PROGRESS) {
                  revealPinnedSessions();
                }
              }}
              onAnimationComplete={() => {
                if (route === "chat") {
                  revealPinnedSessions();
                }
                if (isRouteMorphing) {
                  setRouteMorph((curr) => (curr?.id === routeMorph.id ? null : curr));
                }
              }}
              style={
                !isRouteMorphing
                  ? isFlushRoute
                    ? { flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, width: "100%" }
                    : { width: "100%" }
                  : undefined
              }
            >
              <div
                className={
                  isRouteMorphing && isSequentialMorphRoute && !isFlushRoute
                    ? "route-morph-locked-inner"
                    : undefined
                }
                style={
                  isRouteMorphing && isSequentialMorphRoute
                    ? isFlushRoute
                      ? {
                          width: routeMorph.toRect.width,
                          height: routeMorph.toRect.height,
                          display: "flex",
                          flexDirection: "column",
                          flexShrink: 0,
                        }
                      : {
                          width: routeMorph.toRect.width,
                          flexShrink: 0,
                        }
                    : isFlushRoute
                      ? { flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, width: "100%" }
                      : { width: "100%" }
                }
              >
                {route === "library" && (
                  <LibraryView
                    files={activeFiles}
                    folders={activeFolders}
                    loading={dataSource === "live" && liveLoading}
                    error={dataSource === "live" ? liveError : null}
                    selectedId={selectedId}
                    selectedFolder={selectedFolder}
                    selectedTag={selectedTag}
                    onSelectFolder={setSelectedFolder}
                    onSelectTag={setSelectedTag}
                    onSelectFile={(id) => {
                      setSelectedId(id);
                    }}
                    onOpenPreview={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                    onToggleFavorite={handleToggleFavorite}
                    onTrashFile={handleTrashFile}
                    onUndoFileDelete={undoFileDelete}
                    onTrashFolder={handleTrashFolder}
                    onUndoFolderDelete={undoFolderDelete}
                    pendingFileDeletes={pendingFileDeletes}
                    pendingFolderDeletes={pendingFolderDeletes}
                    onBatchTrash={(ids) => ids.forEach(handleTrashFile)}
                    onBatchFavorite={(ids) => ids.forEach(handleToggleFavorite)}
                    onBatchCurate={(ids) => {
                      showToast(`Prepared curation prompt for ${ids.length} files`);
                      navigateTo("search");
                    }}
                    onSwitchToPreview={() => {
                      setDataSource("preview");
                      setSelectedId(PREVIEW_FILES[0].id);
                    }}
                    isLiveEmpty={dataSource === "live" && !liveLoading && !liveError && liveFiles.length === 0}
                    isTransitioning={isRouteMorphing}
                  />
                )}

                {route === "search" && (
                  <SearchView
                    query={searchQuery}
                    mode={searchMode}
                    busy={searching}
                    results={searchResults}
                    answer={searchAnswer}
                    citations={searchCitations}
                    files={activeFiles}
                    tags={activeTags}
                    onQueryChange={setSearchQuery}
                    onModeChange={setSearchMode}
                    onSubmitSearch={(explicit) => void runSearch(explicit)}
                    onSelectFile={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                    onOpenPreview={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                  />
                )}

                {route === "chat" && (
                  <ChatView
                    sessions={agentChat.sessions}
                    activeSession={agentChat.activeSession}
                    defaultMode={searchMode}
                    backdropScene={backdropScene}
                    sending={agentChat.sending}
                    dataSource={dataSource}
                    focusedFile={focusedChatFile}
                    onClearFocusedFile={() => agentChat.setFocusedFileId(null)}
                    onSelectSession={(sessionId) => {
                      agentChat.setFocusedFileId(null);
                      agentChat.selectSession(sessionId);
                      openChatSession(sessionId);
                    }}
                    onCreateSession={() => {
                      agentChat.openHome();
                      openChatSession(null);
                    }}
                    onRenameSession={agentChat.renameSession}
                    onTogglePinSession={agentChat.togglePinSession}
                    onDeleteSession={handleDeleteChatSession}
                    onSetSessionMode={agentChat.setSessionMode}
                    onSetDefaultMode={setSearchMode}
                    onSendMessage={(prompt) =>
                      void agentChat.sendMessage(prompt, {
                        routeContext: "chat",
                        focusedFileId: agentChat.focusedFileId,
                      })
                    }
                    onOpenFile={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                    onOpenInSearch={(q) => {
                      setSearchQuery(q);
                      navigateTo("search");
                      window.setTimeout(() => void runSearch(q), 25);
                    }}
                  />
                )}

                {route === "timeline" && (
                  <TimelineView
                    files={activeFiles}
                    selectedId={selectedId}
                    pendingFileDeletes={pendingFileDeletes}
                    onSelectFile={(id) => setSelectedId(id)}
                    onOpenPreview={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                    onUndoFileDelete={undoFileDelete}
                    isTransitioning={isRouteMorphing}
                  />
                )}

                {route === "links" && (
                  <SmartLinksView
                    nodes={dataSource === "live" ? [] : PREVIEW_SMART_NODES}
                    edges={dataSource === "live" ? [] : PREVIEW_SMART_EDGES}
                    files={activeFiles}
                    selectedId={selectedId}
                    onSelectFile={(id) => setSelectedId(id)}
                    onOpenPreview={(id) => {
                      setSelectedId(id);
                      setPreviewDialogId(id);
                    }}
                    onAddLink={() => showToast("Link creation arrives with KuzuDB graph layer")}
                  />
                )}

                {route === "curation" && (
                  <CurationView
                    files={activeFiles}
                    folders={activeFolders}
                    duplicates={dataSource === "live" ? [] : PREVIEW_DUPLICATES}
                    jobs={dataSource === "live" ? [] : PREVIEW_JOBS}
                    insights={dataSource === "live" ? [] : PREVIEW_INSIGHTS}
                    onApproveDuplicate={() => showToast("Duplicate consolidation queued cleanly")}
                    onDismissDuplicate={() => showToast("Suggestion dismissed")}
                    onOpenSettings={() => navigateTo("settings")}
                  />
                )}

                {route === "trash" && (
                  <TrashView
                    items={dataSource === "live" ? [] : trashItems}
                    onRestore={handleRestoreTrash}
                    onPurge={handlePurgeTrash}
                  />
                )}

                {route === "settings" && (
                  <SettingsView
                    themePref={themePref}
                    onThemeChange={handleThemeChange}
                    backdropScene={backdropScene}
                    onBackdropSceneChange={(next) => {
                      handleBackdropSceneChange(next);
                      showToast(
                        next === "none"
                          ? "Home backdrop animation disabled"
                          : `Home backdrop set to ${next.replace("_", " ")}`,
                      );
                    }}
                    engine={engine}
                    onEngineChange={(next) => {
                      setEngine(next);
                      showToast(`Processing mode set to ${next.replace("_", " ")}`);
                    }}
                    dataSource={dataSource}
                    folders={activeFolders}
                    monitoringConfig={monitoringConfig}
                    onAddFolder={handleAddWatchedFolder}
                    onUpdateFolder={handleUpdateWatchedFolder}
                    onRemoveFolder={handleRemoveWatchedFolder}
                    onRescanFolder={handleRescanFolder}
                    onRescanAll={handleRescanAllFolders}
                    onUpdateMonitoringConfig={handleUpdateMonitoringConfig}
                    status={status}
                    onExportManifest={handleExportManifest}
                  />
                )}
              </div>
            </motion.div>
          </main>
        </div>
      </div>

      {/* Responsive Mobile Left Drawer */}
      <AnimatePresence>
        {leftDrawerOpen && (
          <>
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLeftDrawerOpen(false)}
            />
            <motion.div
              className="mobile-drawer mobile-drawer--left"
              initial={{ x: -320, opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -320, opacity: 0.6 }}
              transition={SPRING_SMOOTH}
            >
              {makeRail(true, false)}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Solid Neutral Preview & Full Details Dialog */}
      <PreviewDialog
        file={dialogDetails}
        onClose={() => setPreviewDialogId(null)}
        onAskAboutFile={handleAskAboutFile}
        onUpdateNotes={handleUpdateNotes}
        onToggleFavorite={handleToggleFavorite}
        onAddTag={handleAddTag}
        onRemoveTag={handleRemoveTag}
        onRegenerateThumbnail={(id) => void handleRegenerateThumbnail(id)}
        onTrashFile={handleTrashFile}
        onShare={(id) => showToast(`Share link copied for item #${id}`)}
      />

      {/* Global Command Palette */}
      <CommandPalette
        open={commandOpen}
        files={activeFiles}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigateTo}
        onSelectFile={(id) => {
          setSelectedId(id);
          setPreviewDialogId(id);
        }}
        onToggleTheme={() =>
          handleThemeChange(
            (document.documentElement.dataset.theme === "light" ? "dark" : "light"),
          )
        }
        onSearchQuery={(q) => {
          setSearchQuery(q);
          navigateTo("search");
          window.setTimeout(() => void runSearch(q), 20);
        }}
        onOpenAgent={() => {
          if (route !== "chat") {
            agentChat.setDockOpen(true);
          }
        }}
      />

      {/* Persistent Global Agent Dock — available on every non-chat page */}
      {route !== "chat" && (
        <AgentDock
          open={agentChat.dockOpen}
          onOpenChange={agentChat.setDockOpen}
          route={route}
          dataSource={dataSource}
          sessions={agentChat.sessions}
          activeSession={agentChat.activeSession}
          sending={agentChat.sending}
          focusedFile={focusedChatFile}
          onClearFocusedFile={() => agentChat.setFocusedFileId(null)}
          onSelectSession={agentChat.selectSession}
          onNewSession={() => {
            agentChat.setFocusedFileId(null);
            agentChat.createSession({ routeContext: route, activate: true });
          }}
          onSendMessage={(prompt) =>
            void agentChat.sendMessage(prompt, {
              routeContext: route,
              focusedFileId: agentChat.focusedFileId,
            })
          }
          onOpenFullChat={() =>
            navigateTo("chat", null, { chatSessionId: agentChat.activeSession?.id ?? null })
          }
          onOpenFile={(id) => {
            setSelectedId(id);
            setPreviewDialogId(id);
          }}
          onOpenInSearch={(q) => {
            setSearchQuery(q);
            agentChat.setDockOpen(false);
            navigateTo("search");
            window.setTimeout(() => void runSearch(q), 25);
          }}
          onSetMode={(mode) => {
            if (agentChat.activeSession) {
              agentChat.setSessionMode(agentChat.activeSession.id, mode);
            } else {
              agentChat.createSession({ routeContext: route, mode, activate: true });
            }
          }}
        />
      )}

      {/* Transient Toast Feedback */}
      <div className="toast-region" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              className="toast-pill"
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={SPRING_SMOOTH}
            >
              <span>{toast.message}</span>
              {toast.undo && (
                <button
                  type="button"
                  className="toast-undo-btn"
                  onClick={toast.undo}
                >
                  Undo
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
