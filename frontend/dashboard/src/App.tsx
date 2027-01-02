import { gsap } from "gsap";
import { Menu } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AgentDock } from "./components/shell/AgentDock";
import { CommandPalette } from "./components/shell/CommandPalette";
import { LeftRail } from "./components/shell/LeftRail";
import { buildNavPreviews } from "./components/shell/navPreviewData";
import { PreviewDialog } from "./components/shell/PreviewDialog";
import { OnboardingWizard } from "./components/settings/OnboardingWizard";
import type { SetupProgress } from "./components/settings/OnboardingChecklist";
import type { NewWatchedFolderInput } from "./components/settings/WatchedFoldersSection";
import { Banner } from "./components/ui/Banner";
import { BatchResultReport } from "./components/ui/BatchResultReport";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { ShortcutsCheatSheet } from "./components/ui/ShortcutsCheatSheet";
import { Skeleton, SkeletonFileGrid } from "./components/ui/Skeleton";
import type { SaveState } from "./components/ui/SaveStateIndicator";
import type { ConnectionState } from "./components/ui/StatusBadge";
import { NotFoundView } from "./components/views/NotFoundView";
import {
  fetchFile,
  fetchFiles,
  fetchStatus,
  regenerateThumbnail,
  reprocessPath,
  searchFiles,
  updateFileFavorite,
  updateFileNotes,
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
import { describeError, runOptimisticUpdate } from "./lib/optimistic";
import { fileName, formatRelativeUpdated } from "./lib/format";
import {
  captureMorphRect,
  prefersReducedMotion,
  SPRING_SMOOTH,
  type MorphRect,
} from "./lib/motion";
import {
  PREFERENCE_KEYS,
  readBooleanPreference,
  readJsonPreference,
  writeBooleanPreference,
  writeJsonPreference,
} from "./lib/preferences";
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
import { ROUTE_LOADERS, prefetchRoutesOnIdle } from "./lib/routePrefetch";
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
import { useDebouncedValue } from "./lib/useDebouncedValue";
import { useOnlineStatus } from "./lib/useOnlineStatus";
import { useOverlayLayer } from "./lib/useOverlayLayer";
import { useScrollRestoration } from "./lib/useScrollRestoration";
import { useSmoothScroll } from "./lib/useSmoothScroll";
import { PENDING_DELETE_DURATION_MS, usePendingDeletes } from "./lib/usePendingDeletes";
import { useWorkspace, type NavigateOptions } from "./state/WorkspaceContext";
import type {
  BatchItemResult,
  BatchReportEntry,
  DataSourceMode,
  FileDetails,
  FileType,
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

const LibraryView = lazy(ROUTE_LOADERS.library);
const SearchView = lazy(ROUTE_LOADERS.search);
const ChatView = lazy(ROUTE_LOADERS.chat);
const TimelineView = lazy(ROUTE_LOADERS.timeline);
const SmartLinksView = lazy(ROUTE_LOADERS.links);
const ManageView = lazy(ROUTE_LOADERS.manage);
const SettingsView = lazy(ROUTE_LOADERS.settings);

const LIVE_CACHE_KEY = "shelf_live_files_cache_v1";

function RouteLoadingFallback() {
  return (
    <div className="view-stack route-loading-fallback" role="status" aria-busy="true" aria-label="Loading view">
      <div className="section-head">
        <Skeleton width={144} height={24} radius="var(--r-sm)" />
        <Skeleton width={120} height={28} radius="var(--r-pill)" />
      </div>
      <Skeleton width={220} height={30} radius="var(--r-pill)" />
      <SkeletonFileGrid count={6} />
      <span className="sr-only">Loading view…</span>
    </div>
  );
}

const ROUTE_MORPH_DURATION_S = 0.68;
const ROUTE_REVEAL_DURATION_S = 0.38;
const ROUTE_ANIMATION_EASE = "power3.out";
const REDUCED_ROUTE_DURATION_S = 0.12;

export default function App() {
  useSmoothScroll();
  const online = useOnlineStatus();
  const {
    route,
    chatSessionId,
    lastNavigationSource,
    navigationSeq,
    query,
    requestedPath,
    navigate: navigateWorkspace,
    updateQueryParams,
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
  const routeFrameRef = useRef<HTMLDivElement>(null);
  const isRouteMorphing = routeMorph !== null && routeMorph.route === route;

  // Live API state
  const [apiConnection, setApiConnection] = useState<ConnectionState>("connecting");
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [liveFiles, setLiveFiles] = useState<FileSummary[]>([]);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [aiDegraded, setAiDegraded] = useState(false);
  const [batchReport, setBatchReport] = useState<BatchReportEntry | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [missingChatSessionId, setMissingChatSessionId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(() =>
    !readBooleanPreference(PREFERENCE_KEYS.onboardingComplete, false),
  );
  const [checklistProgress, setChecklistProgress] = useState<SetupProgress>(() =>
    readJsonPreference<SetupProgress>(PREFERENCE_KEYS.onboardingChecklist, {
      configured: false,
      scanned: false,
      searched: false,
      themeChosen: false,
    }),
  );
  const [settingsSaveState, setSettingsSaveState] = useState<SaveState>("idle");
  const settingsSaveTimerRef = useRef<number | null>(null);
  const scanTimersRef = useRef<Map<string, number>>(new Map());
  const searchSeqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const lastSearchSignatureRef = useRef("");
  const pendingGoChordRef = useRef<{ key: string; at: number } | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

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
  const [selectedFolder, setSelectedFolder] = useState<string | null>(() => query.folder ?? null);
  const [selectedTag, setSelectedTag] = useState<string | null>(() => query.tag ?? null);
  const [selectedId, setSelectedId] = useState<number | null>(PREVIEW_FILES[0].id);
  const [previewDialogId, setPreviewDialogId] = useState<number | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState(() => query.q ?? "");
  const [searchMode, setSearchMode] = useState<SearchMode>(() =>
    query.mode === "text" || query.mode === "semantic" ? query.mode : "hybrid",
  );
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
  const desktopChatBtnRef = useRef<HTMLButtonElement | null>(null);

  const toggleSessionsPinned = useCallback(() => {
    setSessionsPinned((prev) => {
      const next = !prev;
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
  const [toast, setToast] = useState<{
    message: string;
    undo?: () => void;
    tone?: "info" | "success" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, undo?: () => void, tone: "info" | "success" | "error" = "info") => {
      setToast({ message, undo, tone });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), undo ? 4800 : 2600);
    },
    [],
  );

  const updateChecklistProgress = useCallback((patch: Partial<SetupProgress>) => {
    setChecklistProgress((prev) => {
      const next = { ...prev, ...patch };
      writeJsonPreference(PREFERENCE_KEYS.onboardingChecklist, next);
      return next;
    });
  }, []);

  const markSettingsSaving = useCallback(() => {
    setSettingsSaveState("saving");
    if (settingsSaveTimerRef.current !== null) window.clearTimeout(settingsSaveTimerRef.current);
    settingsSaveTimerRef.current = window.setTimeout(() => {
      setSettingsSaveState("saved");
    }, 480);
  }, []);

  useOverlayLayer({
    open: leftDrawerOpen,
    onEscape: () => setLeftDrawerOpen(false),
    containerRef: drawerRef,
    lockScroll: true,
  });

  useScrollRestoration(
    stageRef,
    route,
    route !== "timeline" && route !== "chat" && route !== "links",
  );

  useEffect(() => {
    const cancel = prefetchRoutesOnIdle([
      "library",
      "search",
      "timeline",
      "links",
      "manage",
      "settings",
      "chat",
    ]);
    return cancel;
  }, []);

  useEffect(
    () => () => {
      if (settingsSaveTimerRef.current !== null) window.clearTimeout(settingsSaveTimerRef.current);
      scanTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      scanTimersRef.current.clear();
      searchAbortRef.current?.abort();
    },
    [],
  );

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
    updateChecklistProgress({ themeChosen: true });
  }, [updateChecklistProgress]);

  const handleBackdropSceneChange = useCallback((nextScene: HomeBackdropScene) => {
    setBackdropScene(nextScene);
    saveBackdropScene(nextScene);
  }, []);

  // Stale-while-revalidate: hydrate cached live data instantly, then refresh.
  const refreshLiveData = useCallback(async (signal?: AbortSignal) => {
    setRefreshing(true);
    try {
      const nextStatus = await fetchStatus(signal);
      if (signal?.aborted) return;
      setStatus(nextStatus);
      setApiConnection("online");
      const res = await fetchFiles({ limit: 100, signal });
      if (signal?.aborted) return;
      setLiveFiles(res.files);
      setLiveError(null);
      const savedAt = Date.now();
      setLastUpdatedAt(savedAt);
      writeJsonPreference(LIVE_CACHE_KEY, { files: res.files, savedAt });
      if (res.files.length > 0) {
        setDataSource("live");
        setSelectedId((prev) => {
          if (prev !== null && res.files.some((file) => file.id === prev)) return prev;
          return res.files[0].id;
        });
      }
    } catch (reason: unknown) {
      if (signal?.aborted) return;
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setApiConnection("offline");
      const cached = readJsonPreference<{ files: FileSummary[]; savedAt: number } | null>(
        LIVE_CACHE_KEY,
        null,
      );
      if (cached && Array.isArray(cached.files) && cached.files.length > 0) {
        // Stale-while-revalidate: keep the cached library visible with a stale indicator.
        setLiveError(null);
        setLastUpdatedAt(cached.savedAt);
      } else {
        setLiveError(describeError(reason, "Orchestration API is unreachable"));
      }
    } finally {
      if (!signal?.aborted) {
        setRefreshing(false);
        setLiveLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const cached = readJsonPreference<{ files: FileSummary[]; savedAt: number } | null>(
      LIVE_CACHE_KEY,
      null,
    );
    if (cached && Array.isArray(cached.files) && cached.files.length > 0) {
      setLiveFiles(cached.files);
      setLastUpdatedAt(cached.savedAt);
      setDataSource("live");
      setSelectedId((prev) =>
        prev !== null && cached.files.some((file) => file.id === prev)
          ? prev
          : cached.files[0].id,
      );
      setLiveLoading(false);
    }
    void refreshLiveData(controller.signal);
    return () => controller.abort();
  }, [refreshLiveData]);

  const handleRetryConnection = useCallback(() => {
    setApiConnection("connecting");
    setLiveError(null);
    setAiDegraded(false);
    void refreshLiveData();
  }, [refreshLiveData]);

  const lastUpdatedLabel = lastUpdatedAt
    ? formatRelativeUpdated(lastUpdatedAt)
    : null;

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
      if (lastNavigationSource === "initial" || lastNavigationSource === "popstate") {
        if (chatSessionId) {
          const exists = agentChat.sessions.some((item) => item.id === chatSessionId);
          if (exists) {
            agentChat.selectSession(chatSessionId);
            setMissingChatSessionId(null);
          } else {
            agentChat.openHome();
            setMissingChatSessionId(chatSessionId);
          }
        } else {
          agentChat.openHome();
          setMissingChatSessionId(null);
        }
      }
      agentChat.setDockOpen(false);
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

  // Deep-link + Back/Forward filter hydration from the URL query string.
  useEffect(() => {
    if (lastNavigationSource === "replace") return;
    if (route === "library") {
      setSelectedFolder(query.folder ?? null);
      setSelectedTag(query.tag ?? null);
    }
    if (route === "search") {
      setSearchQuery(query.q ?? "");
      const urlMode = query.mode;
      if (urlMode === "hybrid" || urlMode === "text" || urlMode === "semantic") {
        setSearchMode(urlMode);
      }
    }
    if (route !== "chat") {
      setMissingChatSessionId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigationSeq, lastNavigationSource, route]);

  useEffect(() => {
    if (route !== "chat") {
      setMissingChatSessionId(null);
      return;
    }
    if (!chatSessionId) {
      setMissingChatSessionId(null);
      return;
    }
    if (agentChat.sessions.some((session) => session.id === chatSessionId)) {
      setMissingChatSessionId(null);
    }
  }, [agentChat.sessions, chatSessionId, route]);

  const handleSelectFolder = useCallback(
    (path: string | null) => {
      setSelectedFolder(path);
      updateQueryParams({ folder: path }, { replace: false });
    },
    [updateQueryParams],
  );

  const handleSelectTag = useCallback(
    (tag: string | null) => {
      setSelectedTag(tag);
      updateQueryParams({ tag }, { replace: false });
    },
    [updateQueryParams],
  );

  // Global keyboard shortcuts: ⌘/Ctrl+K, ⌘/Ctrl+J, ?, [, and g-prefixed navigation.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }
      if (meta && event.key.toLowerCase() === "j") {
        event.preventDefault();
        if (route === "chat") {
          setCommandOpen(false);
        } else {
          agentChat.setDockOpen((open) => !open);
        }
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (typing || meta || event.altKey) return;
      if (event.key === "?") {
        if (!commandOpen) {
          event.preventDefault();
          setShortcutsOpen((open) => !open);
        }
        return;
      }
      if (event.key === "[") {
        setLeftExpanded((prev) => !prev);
        return;
      }
      const now = Date.now();
      const pending = pendingGoChordRef.current;
      if (pending && now - pending.at < 900) {
        const destination = {
          l: "library",
          s: "search",
          t: "timeline",
          c: "chat",
          e: "settings",
        } as const;
        const routeKey = event.key.toLowerCase() as keyof typeof destination;
        if (destination[routeKey]) {
          event.preventDefault();
          pendingGoChordRef.current = null;
          navigateWorkspace(destination[routeKey]);
          return;
        }
      }
      if (event.key.toLowerCase() === "g") {
        pendingGoChordRef.current = { key: event.key, at: now };
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [agentChat, commandOpen, navigateWorkspace, route]);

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
    async (explicitQuery: string, options?: { force?: boolean }) => {
      const q = explicitQuery.trim();
      const signature = `${dataSource}|${q}|${searchMode}`;
      if (!options?.force && signature === lastSearchSignatureRef.current) return;
      searchAbortRef.current?.abort();
      const seq = searchSeqRef.current + 1;
      searchSeqRef.current = seq;
      lastSearchSignatureRef.current = signature;

      if (!q) {
        lastSearchSignatureRef.current = "";
        setSearchResults(null);
        setSearchAnswer(undefined);
        setSearchCitations([]);
        setSearching(false);
        return;
      }

      updateChecklistProgress({ searched: true });

      if (dataSource === "live") {
        const controller = new AbortController();
        searchAbortRef.current = controller;
        setSearching(true);
        try {
          const response = await searchFiles(q, 20, searchMode, controller.signal);
          if (seq !== searchSeqRef.current) return;
          setSearchResults(response.results);
          setSearchAnswer(response.answer);
          setSearchCitations(response.citations ?? []);
          setAiDegraded(false);
        } catch (reason: unknown) {
          if (reason instanceof DOMException && reason.name === "AbortError") return;
          if (seq !== searchSeqRef.current) return;
          lastSearchSignatureRef.current = "";
          setSearchResults([]);
          setSearchAnswer(undefined);
          setSearchCitations([]);
          setAiDegraded(true);
          showToast(describeError(reason, "Search request failed"), undefined, "error");
        } finally {
          if (seq === searchSeqRef.current) setSearching(false);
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
      setSearching(false);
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
    [dataSource, previewDetails, previewFiles, searchMode, showToast, updateChecklistProgress],
  );

  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  // Debounced search-as-you-type with stale-response cancellation.
  useEffect(() => {
    if (route !== "search") return;
    void runSearch(debouncedSearchQuery);
  }, [debouncedSearchQuery, route, runSearch]);

  // Keep search query and mode deep-linkable in the URL.
  useEffect(() => {
    if (route !== "search") return;
    updateQueryParams({
      q: debouncedSearchQuery.trim() || null,
      mode: searchMode === "hybrid" ? null : searchMode,
    });
  }, [debouncedSearchQuery, searchMode, route, updateQueryParams]);

  // Actions (optimistic updates roll back cleanly if a write fails)
  const handleToggleFavorite = useCallback(
    (fileId: number) => {
      if (dataSource === "preview") {
        setPreviewDetails((prev) => {
          const target = prev[fileId];
          if (!target) return prev;
          return { ...prev, [fileId]: { ...target, favorite: !target.favorite } };
        });
        return;
      }
      const liveTarget = liveFiles.find((file) => file.id === fileId);
      const detailTarget = liveSelectedDetails?.id === fileId ? liveSelectedDetails : null;
      if (!liveTarget && !detailTarget) return;
      const nextFavorite = !(detailTarget?.favorite ?? liveTarget?.favorite ?? false);
      const applyFavorite = (favorite: boolean) => {
        setLiveFiles((prev) =>
          prev.map((item) => (item.id === fileId ? { ...item, favorite } : item)),
        );
        setLiveSelectedDetails((prev) =>
          prev && prev.id === fileId ? { ...prev, favorite } : prev,
        );
      };
      void runOptimisticUpdate({
        apply: () => applyFavorite(nextFavorite),
        revert: () => applyFavorite(!nextFavorite),
        commit: async () => {
          await updateFileFavorite(fileId, nextFavorite);
        },
        onError: (error) => {
          showToast(describeError(error, "Couldn’t update favorite"), undefined, "error");
        },
      });
    },
    [dataSource, liveFiles, liveSelectedDetails, showToast],
  );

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

  const handleUpdateNotes = useCallback(
    async (fileId: number, notes: string) => {
      if (dataSource === "preview") {
        setPreviewDetails((prev) => {
          const target = prev[fileId];
          if (!target) return prev;
          return { ...prev, [fileId]: { ...target, notes } };
        });
        return;
      }
      const previousNotes = liveSelectedDetails?.id === fileId ? liveSelectedDetails.notes ?? "" : "";
      const applyNotes = (nextNotes: string) => {
        setLiveSelectedDetails((prev) =>
          prev && prev.id === fileId ? { ...prev, notes: nextNotes } : prev,
        );
      };
      applyNotes(notes);
      try {
        await updateFileNotes(fileId, notes);
      } catch (error) {
        applyNotes(previousNotes);
        showToast(describeError(error, "Couldn’t save notes"), undefined, "error");
        throw error;
      }
    },
    [dataSource, liveSelectedDetails, showToast],
  );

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
      if (selectedFolder === folder.path) handleSelectFolder(null);
    },
    [handleSelectFolder, previewDetails, previewFolders, selectedFolder],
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

  const handleBatchFavorite = useCallback(
    async (ids: number[]) => {
      if (dataSource === "preview") {
        const existingIds = ids.filter((id) => Boolean(previewDetails[id]));
        setPreviewDetails((prev) => {
          const next = { ...prev };
          for (const id of existingIds) {
            if (next[id]) next[id] = { ...next[id], favorite: true };
          }
          return next;
        });
        const failed: BatchItemResult[] = ids
          .filter((id) => !previewDetails[id])
          .map((id) => ({
            file_id: id,
            ok: false,
            error_code: "E_NOT_FOUND",
            error_reason: "File is no longer in the active library",
          }));
        setBatchReport({
          operation: "Favorite",
          total: ids.length,
          succeeded: existingIds.length,
          failed,
        });
        showToast(
          failed.length > 0
            ? `Favorited ${existingIds.length} of ${ids.length} files`
            : `Favorited ${existingIds.length} file${existingIds.length === 1 ? "" : "s"}`,
          undefined,
          failed.length > 0 ? "error" : "success",
        );
        return;
      }

      const previousFavorite = new Map<number, boolean>();
      for (const id of ids) {
        const target = liveFiles.find((file) => file.id === id);
        previousFavorite.set(id, Boolean(target?.favorite));
      }
      setLiveFiles((prev) =>
        prev.map((file) => (ids.includes(file.id) ? { ...file, favorite: true } : file)),
      );
      const results = await Promise.allSettled(ids.map((id) => updateFileFavorite(id, true)));
      const failedIds = new Set<number>();
      const failed: BatchItemResult[] = [];
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          const id = ids[index];
          failedIds.add(id);
          const reason = result.reason as { code?: string } | null;
          failed.push({
            file_id: id,
            ok: false,
            error_code: reason?.code ?? "write_failed",
            error_reason: describeError(result.reason, "Request failed"),
          });
        }
      });
      if (failedIds.size > 0) {
        setLiveFiles((prev) =>
          prev.map((file) =>
            failedIds.has(file.id)
              ? { ...file, favorite: previousFavorite.get(file.id) ?? false }
              : file,
          ),
        );
      }
      const succeeded = ids.length - failed.length;
      setBatchReport({ operation: "Favorite", total: ids.length, succeeded, failed });
      showToast(
        failed.length > 0
          ? `Favorited ${succeeded} of ${ids.length} files`
          : `Favorited ${succeeded} file${succeeded === 1 ? "" : "s"}`,
        undefined,
        failed.length > 0 ? "error" : "success",
      );
    },
    [dataSource, liveFiles, previewDetails, showToast],
  );

  const handleBatchTrash = useCallback(
    (ids: number[]) => {
      if (dataSource === "preview") {
        const existingIds = ids.filter((id) => Boolean(previewDetails[id]));
        existingIds.forEach((id) => scheduleFileDelete(id));
        const failed: BatchItemResult[] = ids
          .filter((id) => !previewDetails[id])
          .map((id) => ({
            file_id: id,
            ok: false,
            error_code: "E_NOT_FOUND",
            error_reason: "File is no longer in the active library",
          }));
        setBatchReport({
          operation: "Move to Trash",
          total: ids.length,
          succeeded: existingIds.length,
          failed,
        });
        showToast(
          `Moving ${existingIds.length} file${existingIds.length === 1 ? "" : "s"} to Trash — undo inline before removal`,
          undefined,
          failed.length > 0 ? "error" : "info",
        );
        return;
      }
      const failed: BatchItemResult[] = ids.map((id) => ({
        file_id: id,
        ok: false,
        error_code: "E_PHASE2_WRITE",
        error_reason: "Trash write endpoint arrives with Phase 2 API",
      }));
      setBatchReport({ operation: "Move to Trash", total: ids.length, succeeded: 0, failed });
      showToast("Trash API arrives with Phase 2", undefined, "error");
    },
    [dataSource, previewDetails, scheduleFileDelete, showToast],
  );

  useEffect(() => {
    if (!batchReport) return;
    const timer = window.setTimeout(() => setBatchReport(null), 10_000);
    return () => window.clearTimeout(timer);
  }, [batchReport]);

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
        file_types: input.file_types?.length ? input.file_types : DEFAULT_FILE_TYPES,
        ignore_patterns: [],
        source: "user",
      };
      setActiveFoldersState((prev) => [...prev, nextFolder]);
      updateChecklistProgress({ configured: true });
      markSettingsSaving();
      showToast(
        dataSource === "live"
          ? `Added ${nextFolder.path} (local UI draft until API endpoint ships)`
          : `Now monitoring ${nextFolder.path}`,
        undefined,
        "success",
      );
    },
    [dataSource, markSettingsSaving, setActiveFoldersState, showToast, updateChecklistProgress],
  );

  const handleUpdateWatchedFolder = useCallback(
    (folderId: string, patch: Partial<WatchedFolder>) => {
      setActiveFoldersState((prev) =>
        updateFolderById(prev, folderId, (folder) => ({ ...folder, ...patch })),
      );
      const isScanPatch = "scanning" in patch || "scan_progress" in patch;
      if (!isScanPatch) {
        markSettingsSaving();
        if (
          "privacy" in patch ||
          "file_types" in patch ||
          "recursive" in patch ||
          "ignore_patterns" in patch
        ) {
          updateChecklistProgress({ configured: true });
        }
      }
    },
    [markSettingsSaving, setActiveFoldersState, updateChecklistProgress],
  );

  const handleRemoveWatchedFolder = useCallback(
    (folderId: string) => {
      const list = dataSource === "live" ? liveFolders : previewFolders;
      const targetIndex = list.findIndex((item) => item.id === folderId);
      const target = targetIndex >= 0 ? list[targetIndex] : null;
      if (!target) return;
      setActiveFoldersState((prev) => prev.filter((item) => item.id !== folderId));
      if (selectedFolder === target.path) handleSelectFolder(null);
      markSettingsSaving();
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
    [
      dataSource,
      handleSelectFolder,
      liveFolders,
      markSettingsSaving,
      previewFolders,
      selectedFolder,
      setActiveFoldersState,
      showToast,
    ],
  );

  const handleRescanFolder = useCallback(
    (folderId: string) => {
      const list = dataSource === "live" ? liveFolders : previewFolders;
      const target = list.find((item) => item.id === folderId);
      if (!target) return;

      const existingTimer = scanTimersRef.current.get(folderId);
      if (existingTimer !== undefined) window.clearInterval(existingTimer);
      updateChecklistProgress({ scanned: true });
      handleUpdateWatchedFolder(folderId, { scanning: true, scan_progress: dataSource === "live" ? undefined : 0 });

      if (dataSource === "live") {
        reprocessPath(target.path)
          .then((res) => {
            handleUpdateWatchedFolder(folderId, {
              scanning: false,
              scan_progress: undefined,
              last_scan: "Queued",
            });
            showToast(`Rescan queued (${res.job_id})`, undefined, "success");
          })
          .catch((reason: unknown) => {
            handleUpdateWatchedFolder(folderId, { scanning: false, scan_progress: undefined });
            showToast(describeError(reason, "Rescan endpoint unavailable"), undefined, "error");
          });
        return;
      }

      let progress = 0;
      const timer = window.setInterval(() => {
        progress = Math.min(100, progress + 11 + Math.round(Math.random() * 7));
        if (progress >= 100) {
          window.clearInterval(timer);
          scanTimersRef.current.delete(folderId);
          handleUpdateWatchedFolder(folderId, {
            scanning: false,
            scan_progress: undefined,
            last_scan: "Just now",
          });
          showToast(`Rescanned ${target.path}`, undefined, "success");
          return;
        }
        handleUpdateWatchedFolder(folderId, { scan_progress: progress });
      }, 75);
      scanTimersRef.current.set(folderId, timer);
    },
    [
      dataSource,
      handleUpdateWatchedFolder,
      liveFolders,
      previewFolders,
      showToast,
      updateChecklistProgress,
    ],
  );

  const handleRescanAllFolders = useCallback(() => {
    const list = dataSource === "live" ? liveFolders : previewFolders;
    if (list.length === 0) return;
    const existingAllTimer = scanTimersRef.current.get("__all__");
    if (existingAllTimer !== undefined) window.clearInterval(existingAllTimer);
    updateChecklistProgress({ scanned: true });
    setActiveFoldersState((prev) =>
      prev.map((folder) => ({
        ...folder,
        scanning: true,
        scan_progress: dataSource === "live" ? undefined : 0,
      })),
    );

    if (dataSource === "live") {
      void Promise.allSettled(list.map((folder) => reprocessPath(folder.path))).then((results) => {
        const succeeded = results.filter((item) => item.status === "fulfilled").length;
        setActiveFoldersState((prev) =>
          prev.map((folder) => ({
            ...folder,
            scanning: false,
            scan_progress: undefined,
            last_scan: succeeded > 0 ? "Queued" : folder.last_scan,
          })),
        );
        showToast(
          succeeded > 0
            ? `Queued rescan for ${succeeded}/${list.length} folders`
            : "Rescan endpoint unavailable on orchestration API",
          undefined,
          succeeded > 0 ? "success" : "error",
        );
      });
      return;
    }

    let progress = 0;
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 10 + Math.round(Math.random() * 8));
      if (progress >= 100) {
        window.clearInterval(timer);
        scanTimersRef.current.delete("__all__");
        setActiveFoldersState((prev) =>
          prev.map((folder) => ({
            ...folder,
            scanning: false,
            scan_progress: undefined,
            last_scan: "Just now",
          })),
        );
        showToast(`Rescanned ${list.length} watched folders`, undefined, "success");
        return;
      }
      setActiveFoldersState((prev) =>
        prev.map((folder) => ({ ...folder, scan_progress: progress })),
      );
    }, 80);
    scanTimersRef.current.set("__all__", timer);
  }, [
    dataSource,
    liveFolders,
    previewFolders,
    setActiveFoldersState,
    showToast,
    updateChecklistProgress,
  ]);

  const handleApplyScanScope = useCallback(
    (fileTypes: FileType[], recursive: boolean) => {
      setActiveFoldersState((prev) =>
        prev.map((folder) => ({ ...folder, file_types: fileTypes, recursive })),
      );
      updateChecklistProgress({ configured: true });
      markSettingsSaving();
    },
    [markSettingsSaving, setActiveFoldersState, updateChecklistProgress],
  );

  const handleWizardComplete = useCallback(() => {
    writeBooleanPreference(PREFERENCE_KEYS.onboardingComplete, true);
    setWizardOpen(false);
    showToast("Setup complete — Shelf is ready to browse", undefined, "success");
  }, [showToast]);

  const handleWizardSkip = useCallback(() => {
    writeBooleanPreference(PREFERENCE_KEYS.onboardingComplete, true);
    setWizardOpen(false);
  }, []);

  const handleUpdateMonitoringConfig = useCallback(
    (patch: Partial<MonitoringConfig>) => {
      setMonitoringConfig((prev) => ({ ...prev, ...patch }));
      markSettingsSaving();
      updateChecklistProgress({ configured: true });
    },
    [markSettingsSaving, updateChecklistProgress],
  );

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
      setMissingChatSessionId(null);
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
        agentChat.setDockOpen(false);
      }

      navigateWorkspace(next, options);
    },
    [agentChat, navigateWorkspace, route],
  );

  // Clear leftover GSAP morph geometry only after React has committed the
  // frame back to document flow. Clearing before the class swap leaves a
  // fixed-position frame with auto bounds for a frame, causing a visible flicker.
  useLayoutEffect(() => {
    if (isRouteMorphing) return;
    const frame = routeFrameRef.current;
    if (!frame) return;
    gsap.set(frame, { clearProps: "left,top,height,borderRadius,opacity" });
  }, [isRouteMorphing]);

  useLayoutEffect(() => {
    const frame = routeFrameRef.current;
    if (!frame) return;
    const reduced = prefersReducedMotion();
    const activeMorph =
      routeMorph !== null && routeMorph.route === route ? routeMorph : null;

    const timeline = gsap.timeline({
      onComplete: () => {
        if (activeMorph) {
          setRouteMorph((curr) => (curr?.id === activeMorph.id ? null : curr));
        } else {
          gsap.set(frame, { clearProps: "opacity,transform" });
        }
      },
    });

    if (activeMorph) {
      const { fromRect, toRect } = activeMorph;
      gsap.set(frame, {
        left: fromRect.left,
        top: fromRect.top,
        width: fromRect.width,
        height: fromRect.height,
        borderRadius: fromRect.borderRadius,
        opacity: 1,
      });
      timeline.to(frame, {
        left: toRect.left,
        top: toRect.top,
        width: toRect.width,
        height: toRect.height,
        borderRadius: 0,
        duration: reduced ? REDUCED_ROUTE_DURATION_S : ROUTE_MORPH_DURATION_S,
        ease: ROUTE_ANIMATION_EASE,
      });
    } else {
      gsap.set(frame, { opacity: 0, y: reduced ? 0 : 6 });
      timeline.to(frame, {
        opacity: 1,
        y: 0,
        duration: reduced ? REDUCED_ROUTE_DURATION_S : ROUTE_REVEAL_DURATION_S,
        ease: ROUTE_ANIMATION_EASE,
      });
    }

    return () => {
      timeline.kill();
    };
  }, [route]);

  useEffect(() => {
    if (!routeMorph) return;
    const timer = window.setTimeout(() => {
      setRouteMorph((curr) => (curr?.id === routeMorph.id ? null : curr));
    }, 850);
    return () => window.clearTimeout(timer);
  }, [routeMorph]);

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
        handleSelectFolder(path);
        setLeftDrawerOpen(false);
      }}
      onSelectTag={(tag) => {
        handleSelectTag(tag);
        setLeftDrawerOpen(false);
      }}
      counts={{
        library: activeFiles.length,
        manage: dataSource === "live" ? 0 : PREVIEW_DUPLICATES.length + trashItems.length,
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

  const isFlushRoute = route === "links" || route === "timeline" || route === "chat";
  const isSequentialMorphRoute = route === "library" || route === "timeline";

  return (
    <div className="workspace-outer">
      <div
        className="workspace-shell"
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <div className="desktop-rail">
          {makeRail(leftExpanded, true)}
        </div>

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

          <div className="system-banner-stack" aria-label="Connection and service status">
            {!online && (
              <Banner
                tone="risk"
                title="You’re offline"
                live="assertive"
                action={{ label: "Retry", onClick: handleRetryConnection }}
              >
                Showing cached library data. Changes wait until your connection returns.
              </Banner>
            )}
            {online && apiConnection === "offline" && (
              <Banner
                tone="risk"
                title="Reconnecting to local service"
                live="polite"
                action={{ label: "Retry now", onClick: handleRetryConnection }}
              >
                Can’t reach the Go orchestration service; retrying with exponential backoff and
                jitter.{" "}
                {dataSource === "preview"
                  ? "Interactive preview data remains available."
                  : "Showing the last cached library while reconnecting."}
              </Banner>
            )}
            {online && apiConnection === "connecting" && liveLoading && (
              <Banner tone="review" title="Connecting to local service…" live="polite">
                Checking orchestration status and loading your library.
              </Banner>
            )}
            {online && aiDegraded && (
              <Banner
                tone="review"
                title="Degraded mode · AI service unavailable"
                live="polite"
                action={{
                  label: "Retry AI",
                  onClick: () => {
                    setAiDegraded(false);
                    if (route === "search" && searchQuery.trim()) {
                      void runSearch(searchQuery, { force: true });
                    }
                  },
                }}
              >
                Local browsing and cached results stay available; semantic search and answer
                generation are paused until the retrieval service reconnects.
              </Banner>
            )}
          </div>

          <main
            id="main-content"
            tabIndex={-1}
            aria-label="Workspace content"
            ref={stageRef}
            className={
              route === "links"
                ? "stage-scroll stage-scroll--canvas"
                : route === "timeline" || route === "chat"
                  ? "stage-scroll stage-scroll--locked"
                  : "stage-scroll shelf-scroll"
            }
          >
            <div
              key={route}
              ref={routeFrameRef}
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
                <ErrorBoundary key={route} label="This view">
                  <Suspense fallback={<RouteLoadingFallback />}>
                {route === "library" && (
                  <LibraryView
                    files={activeFiles}
                    folders={activeFolders}
                    loading={dataSource === "live" && liveLoading}
                    error={dataSource === "live" ? liveError : null}
                    selectedId={selectedId}
                    selectedFolder={selectedFolder}
                    selectedTag={selectedTag}
                    onSelectFolder={handleSelectFolder}
                    onSelectTag={handleSelectTag}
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
                    onBatchTrash={handleBatchTrash}
                    onBatchFavorite={(ids) => void handleBatchFavorite(ids)}
                    onBatchCurate={(ids) => {
                      setBatchReport({
                        operation: "Curate",
                        total: ids.length,
                        succeeded: ids.length,
                        failed: [],
                      });
                      showToast(`Prepared curation prompt for ${ids.length} files`, undefined, "success");
                      navigateTo("search");
                    }}
                    onSwitchToPreview={() => {
                      setDataSource("preview");
                      setSelectedId(PREVIEW_FILES[0].id);
                    }}
                    onRetry={handleRetryConnection}
                    onRefresh={() => void refreshLiveData()}
                    refreshing={refreshing}
                    lastUpdatedLabel={lastUpdatedLabel}
                    onOpenSettings={() => navigateTo("settings")}
                    onOpenWizard={() => setWizardOpen(true)}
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
                    onSubmitSearch={(explicit) => void runSearch(explicit ?? searchQuery, { force: true })}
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

                {route === "chat" && missingChatSessionId && (
                  <NotFoundView
                    title="Chat session not found"
                    description="This chat deep link points to a session that was deleted or never saved on this device."
                    requestedPath={`/chat/${encodeURIComponent(missingChatSessionId)}`}
                    onGoHome={() => {
                      setMissingChatSessionId(null);
                      navigateTo("chat", null, { chatSessionId: null });
                    }}
                    onGoLibrary={() => {
                      setMissingChatSessionId(null);
                      navigateTo("library");
                    }}
                    onGoSearch={() => {
                      setMissingChatSessionId(null);
                      navigateTo("search");
                    }}
                  />
                )}

                {route === "chat" && !missingChatSessionId && (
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
                      void runSearch(q, { force: true });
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
                    loading={dataSource === "live" && liveLoading}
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

                {route === "manage" && (
                  <ManageView
                    files={activeFiles}
                    folders={activeFolders}
                    duplicates={dataSource === "live" ? [] : PREVIEW_DUPLICATES}
                    jobs={dataSource === "live" ? [] : PREVIEW_JOBS}
                    insights={dataSource === "live" ? [] : PREVIEW_INSIGHTS}
                    trashItems={dataSource === "live" ? [] : trashItems}
                    onApproveDuplicate={() => showToast("Duplicate consolidation queued cleanly")}
                    onDismissDuplicate={() => showToast("Suggestion dismissed")}
                    onOpenSettings={() => navigateTo("settings")}
                    onRestoreTrash={handleRestoreTrash}
                    onPurgeTrash={handlePurgeTrash}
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
                      markSettingsSaving();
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
                    onOpenWizard={() => setWizardOpen(true)}
                    onTrySearch={() => navigateTo("search")}
                    saveState={settingsSaveState}
                    checklistProgress={checklistProgress}
                  />
                )}

                {route === "not_found" && (
                  <NotFoundView
                    requestedPath={requestedPath}
                    onGoHome={() => navigateTo("chat")}
                    onGoLibrary={() => navigateTo("library")}
                    onGoSearch={() => navigateTo("search")}
                  />
                )}
                  </Suspense>
                </ErrorBoundary>
              </div>
            </div>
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
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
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
      <ErrorBoundary label="Preview dialog">
      <PreviewDialog
        file={dialogDetails}
        fileIds={activeFiles.map((file) => file.id)}
        onNavigateFile={(id) => {
          setSelectedId(id);
          setPreviewDialogId(id);
        }}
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
      </ErrorBoundary>

      {/* Global Command Palette */}
      <CommandPalette
        open={commandOpen}
        files={activeFiles}
        onClose={() => setCommandOpen(false)}
        onNavigate={navigateTo}
        onOpenShortcuts={() => {
          setCommandOpen(false);
          setShortcutsOpen(true);
        }}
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
          void runSearch(q, { force: true });
        }}
        onOpenAgent={() => {
          if (route !== "chat") {
            agentChat.setDockOpen(true);
          }
        }}
      />

      {/* Persistent Global Agent Dock — available on every non-chat page */}
      {route !== "chat" && (
        <ErrorBoundary label="Agent dock">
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
            void runSearch(q, { force: true });
          }}
          onSetMode={(mode) => {
            if (agentChat.activeSession) {
              agentChat.setSessionMode(agentChat.activeSession.id, mode);
            } else {
              agentChat.createSession({ routeContext: route, mode, activate: true });
            }
          }}
        />
        </ErrorBoundary>
      )}

      <BatchResultReport
        report={batchReport}
        onDismiss={() => setBatchReport(null)}
        resolveLabel={(id) => {
          const file = activeFiles.find((item) => item.id === id);
          return file ? fileName(file.path) : `Item #${id}`;
        }}
      />

      <ShortcutsCheatSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <OnboardingWizard
        open={wizardOpen}
        existingFolders={activeFolders}
        onAddFolder={handleAddWatchedFolder}
        onApplyScanScope={handleApplyScanScope}
        onComplete={handleWizardComplete}
        onSkip={handleWizardSkip}
      />

      {/* Transient Toast Feedback */}
      <div className="toast-region" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              className={`toast-pill${toast.tone === "error" ? " toast-pill--error" : toast.tone === "success" ? " toast-pill--success" : ""}`}
              role={toast.tone === "error" ? "alert" : "status"}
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
