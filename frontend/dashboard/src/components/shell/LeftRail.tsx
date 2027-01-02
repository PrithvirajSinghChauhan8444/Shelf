import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Command,
  Folder,
  FolderLock,
  FolderOpen,
  Hash,
  Layers,
  LayoutGrid,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  captureMorphRect,
  HOVER_INTENT_DWELL_MS,
  HOVER_INTENT_MOVE_TOLERANCE_PX,
  INSTANT_TRANSITION,
  NAV_HOVER_CLOSE_DELAY_MS,
  prefersReducedMotion,
  SPRING_SNAPPY,
  type MorphRect,
} from "../../lib/motion";
import type {
  ChatSession,
  DataSourceMode,
  NavRoute,
  TagRecord,
  ThemePreference,
  WatchedFolder,
} from "../../types";
import { BrandMark } from "../ui/BrandMark";
import { SegmentedControl } from "../ui/SegmentedControl";
import { prefetchRoute } from "../../lib/routePrefetch";
import type { ConnectionState } from "../ui/StatusBadge";
import { Tooltip } from "../ui/Tooltip";
import { ManageWidget, SearchSubmenu, SettingsSubmenu } from "./DockSubmenus";
import { OriginMorphPopover } from "./OriginMorphPopover";
import { SessionsSubmenu } from "./SessionsSubmenu";
import { SessionsSurface } from "./SessionsSurface";
import type {
  ManagePreview,
  NavPreviewMap,
  SearchPreview,
  SettingsPreview,
} from "./navPreviewData";

type DockGroup = "library" | "search" | "chat" | "manage" | "settings";

interface HoveredSubmenuState {
  folder: WatchedFolder;
  anchorRect: MorphRect;
  originRight: number;
  maxHeight: number;
}

interface PendingFlyout {
  folder: WatchedFolder;
  rowEl: HTMLElement;
}

interface PendingSubmenu {
  group: DockGroup;
  requireHover: boolean;
}

interface LeftRailProps {
  route: NavRoute;
  expanded: boolean;
  onToggleExpanded: () => void;
  onNavigate: (route: NavRoute, fromMorphRect?: MorphRect | null) => void;
  onOpenCommand: () => void;
  folders: WatchedFolder[];
  tags: TagRecord[];
  selectedFolder: string | null;
  selectedTag: string | null;
  onSelectFolder: (path: string | null) => void;
  onSelectTag: (tag: string | null) => void;
  counts: {
    library: number;
    manage: number;
    links: number;
    indexed: number;
  };
  connection: ConnectionState;
  connectionDetail?: string;
  themePref: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
  dataSource: DataSourceMode;
  onDataSourceChange: (mode: DataSourceMode) => void;
  navPreviews: NavPreviewMap;
  chatSessions: ChatSession[];
  activeChatSessionId: string | null;
  sessionsPinned: boolean;
  onToggleSessionsPinned: () => void;
  onSelectChatSession: (sessionId: string, fromMorphRect?: MorphRect | null) => void;
  onCreateNewChat: (fromMorphRect?: MorphRect | null) => void;
  onTogglePinChatSession: (sessionId: string) => void;
  onDeleteChatSession: (sessionId: string) => void;
  chatAnchorRef?: RefObject<HTMLButtonElement | null>;
  enableHoverPeek?: boolean;
}

const DESKTOP_DOCK_ITEMS: Array<{
  id: DockGroup;
  label: string;
  icon: typeof LayoutGrid;
  defaultRoute: NavRoute;
  routes: NavRoute[];
}> = [
  { id: "library", label: "Library", icon: LayoutGrid, defaultRoute: "library", routes: ["library", "timeline", "links"] },
  { id: "search", label: "Search", icon: Search, defaultRoute: "search", routes: ["search"] },
  { id: "chat", label: "Chat", icon: MessageSquare, defaultRoute: "chat", routes: ["chat"] },
  { id: "manage", label: "Manage", icon: Layers, defaultRoute: "manage", routes: ["manage"] },
  { id: "settings", label: "Settings", icon: Settings, defaultRoute: "settings", routes: ["settings"] },
];

const MOBILE_NAV_ITEMS: Array<{ id: NavRoute; label: string; icon: typeof LayoutGrid }> = [
  { id: "library", label: "Library", icon: LayoutGrid },
  { id: "search", label: "Search", icon: Search },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "timeline", label: "Timeline", icon: CalendarDays },
  { id: "links", label: "Smart Links", icon: Network },
  { id: "manage", label: "Manage", icon: Layers },
  { id: "settings", label: "Settings", icon: Settings },
];

const CLOSE_GRACE_MS = NAV_HOVER_CLOSE_DELAY_MS + 30;
const DOCK_FLOW_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 30,
  mass: 0.78,
};
const DOCK_GLYPH_SPRING = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30,
  mass: 0.72,
};

function fallbackDockCenterY(group: DockGroup | null): number {
  const index = group ? DESKTOP_DOCK_ITEMS.findIndex((item) => item.id === group) : 0;
  return 6 + Math.max(0, index) * 54 + 18;
}

export function LeftRail({
  route,
  expanded,
  onToggleExpanded,
  onNavigate,
  onOpenCommand,
  folders,
  tags,
  selectedFolder,
  selectedTag,
  onSelectFolder,
  onSelectTag,
  counts,
  connection,
  connectionDetail,
  themePref,
  onThemeChange,
  dataSource,
  onDataSourceChange,
  navPreviews,
  chatSessions,
  activeChatSessionId,
  sessionsPinned,
  onToggleSessionsPinned,
  onSelectChatSession,
  onCreateNewChat,
  onTogglePinChatSession,
  onDeleteChatSession,
  chatAnchorRef,
  enableHoverPeek = true,
}: LeftRailProps) {
  const isFloatingDock = enableHoverPeek;

  const [treeMode, setTreeMode] = useState<"folders" | "tags">("folders");
  const [treeQuery, setTreeQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    isFloatingDock ? ({} as Record<string, boolean>) : { "f-photos": true, "f-docs": true },
  );
  const [activeSubmenu, setActiveSubmenu] = useState<DockGroup | null>(null);
  const [hoveredDockItem, setHoveredDockItem] = useState<DockGroup | null>(null);
  const [submenuOrigin, setSubmenuOrigin] = useState<{
    anchorRect: MorphRect;
    dockRight: number;
    maxHeight: number;
  } | null>(null);
  const [submenuDismissKey, setSubmenuDismissKey] = useState(0);
  const [hoveredSubmenu, setHoveredSubmenu] = useState<HoveredSubmenuState | null>(null);
  const [drawerStatusOpen, setDrawerStatusOpen] = useState(false);

  const railRef = useRef<HTMLElement>(null);
  const dockNavRef = useRef<HTMLElement>(null);
  const dockBtnRefs = useRef<Partial<Record<DockGroup, HTMLButtonElement | null>>>({});
  const popoverRef = useRef<HTMLDivElement>(null);
  const chatSurfaceRef = useRef<HTMLDivElement>(null);
  const folderFlyoutRef = useRef<HTMLDivElement>(null);
  const statusBtnRef = useRef<HTMLButtonElement>(null);

  const intentTimerRef = useRef<number | null>(null);
  const intentCandidateRef = useRef<DockGroup | null>(null);
  const intentOriginRef = useRef<{ x: number; y: number } | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const flyoutOpenTimerRef = useRef<number | null>(null);
  const flyoutCloseTimerRef = useRef<number | null>(null);
  const activeSubmenuRef = useRef<DockGroup | null>(null);
  activeSubmenuRef.current = activeSubmenu;
  const hoveredDockRef = useRef<DockGroup | null>(null);
  hoveredDockRef.current = hoveredDockItem;
  const hoveredSubmenuRef = useRef<HoveredSubmenuState | null>(null);
  hoveredSubmenuRef.current = hoveredSubmenu;
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const pendingSubmenuRef = useRef<PendingSubmenu | null>(null);
  const submenuExitInFlightRef = useRef(false);
  const pendingFlyoutRef = useRef<PendingFlyout | null>(null);
  const flyoutExitInFlightRef = useRef(false);
  const hoveredFolderRowRef = useRef<HTMLElement | null>(null);

  const hasActiveFilter = selectedFolder !== null || selectedTag !== null;
  const isChatPinned = isFloatingDock && sessionsPinned && route === "chat";
  const indexedPct = counts.library > 0 ? Math.round((counts.indexed / counts.library) * 100) : 0;
  const dotColor =
    connection === "online"
      ? "var(--safe)"
      : connection === "preview"
        ? "var(--review)"
        : connection === "offline"
          ? "var(--risk)"
          : "var(--ink-muted)";

  const cancelHoverIntent = useCallback(() => {
    if (intentTimerRef.current !== null) {
      window.clearTimeout(intentTimerRef.current);
      intentTimerRef.current = null;
    }
    intentCandidateRef.current = null;
    intentOriginRef.current = null;
  }, []);

  const clearTimers = useCallback(() => {
    cancelHoverIntent();
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, [cancelHoverIntent]);

  const clearFlyoutTimers = useCallback(() => {
    if (flyoutOpenTimerRef.current !== null) {
      window.clearTimeout(flyoutOpenTimerRef.current);
      flyoutOpenTimerRef.current = null;
    }
    if (flyoutCloseTimerRef.current !== null) {
      window.clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
  }, []);

  const canHover = useCallback(() => {
    if (!isFloatingDock) return false;
    return !window.matchMedia?.("(pointer: coarse)").matches;
  }, [isFloatingDock]);

  const measureOrigin = useCallback((group: DockGroup) => {
    const railRect = railRef.current?.getBoundingClientRect();
    const anchorRect = captureMorphRect(dockBtnRefs.current[group] ?? null, 13);
    if (!anchorRect) return null;
    const pad = 16;
    const maxHeight = Math.max(
      260,
      Math.min(group === "chat" ? 680 : 540, window.innerHeight - pad * 2),
    );
    const dockRight = railRect?.right ?? anchorRect.left + anchorRect.width;
    return { anchorRect, dockRight, maxHeight };
  }, []);

  const isSubmenuSurfaceVisible = useCallback(() => {
    const group = activeSubmenuRef.current;
    if (group === null) return false;
    return !(group === "chat" && sessionsPinned && route === "chat");
  }, [route, sessionsPinned]);

  const beginFlyoutExit = useCallback(() => {
    const current = hoveredSubmenuRef.current;
    if (
      current !== null &&
      activeSubmenuRef.current === "library" &&
      Boolean(current.folder.children?.length)
    ) {
      flyoutExitInFlightRef.current = true;
    }
    setHoveredSubmenu(null);
  }, []);

  const finalizeSubmenuOpen = useCallback(
    (group: DockGroup) => {
      const origin = measureOrigin(group);
      if (!origin) return false;
      if (group !== "library") {
        clearFlyoutTimers();
        pendingFlyoutRef.current = null;
        beginFlyoutExit();
      }
      pendingSubmenuRef.current = null;
      submenuExitInFlightRef.current = false;
      setSubmenuOrigin(origin);
      setActiveSubmenu(group);
      return true;
    },
    [beginFlyoutExit, clearFlyoutTimers, measureOrigin],
  );

  const requestSubmenuTransition = useCallback(
    (group: DockGroup, requireHover: boolean) => {
      if (activeSubmenuRef.current === group) {
        pendingSubmenuRef.current = null;
        return;
      }
      if (submenuExitInFlightRef.current) {
        pendingSubmenuRef.current = { group, requireHover };
        return;
      }
      if (activeSubmenuRef.current !== null && isSubmenuSurfaceVisible()) {
        pendingSubmenuRef.current = { group, requireHover };
        submenuExitInFlightRef.current = true;
        if (activeSubmenuRef.current === "library" || group !== "library") {
          clearFlyoutTimers();
          pendingFlyoutRef.current = null;
          beginFlyoutExit();
        }
        setActiveSubmenu(null);
        return;
      }
      finalizeSubmenuOpen(group);
    },
    [beginFlyoutExit, clearFlyoutTimers, finalizeSubmenuOpen, isSubmenuSurfaceVisible],
  );

  const closeAllSubmenus = useCallback(() => {
    clearTimers();
    clearFlyoutTimers();
    pendingSubmenuRef.current = null;
    pendingFlyoutRef.current = null;
    if (isSubmenuSurfaceVisible()) {
      submenuExitInFlightRef.current = true;
    }
    beginFlyoutExit();
    setActiveSubmenu(null);
    if (expandedRef.current && isFloatingDock) {
      onToggleExpanded();
    }
  }, [
    beginFlyoutExit,
    clearFlyoutTimers,
    clearTimers,
    isFloatingDock,
    isSubmenuSurfaceVisible,
    onToggleExpanded,
  ]);

  /**
   * Navigation dismisses the hover menu immediately without waiting for hover-out
   * or playing the retract animation, so the destination page can expand from the
   * captured popover rect unobstructed.
   */
  const dismissAllSubmenusForNavigation = useCallback(() => {
    clearTimers();
    clearFlyoutTimers();
    pendingSubmenuRef.current = null;
    pendingFlyoutRef.current = null;
    submenuExitInFlightRef.current = false;
    flyoutExitInFlightRef.current = false;
    setHoveredSubmenu(null);
    setActiveSubmenu(null);
    if (isSubmenuSurfaceVisible()) {
      setSubmenuDismissKey((prev) => prev + 1);
    }
  }, [clearFlyoutTimers, clearTimers, isSubmenuSurfaceVisible]);

  const scheduleSubmenuOpen = useCallback(
    (group: DockGroup) => {
      if (!canHover()) return;
      if (group === "chat" && sessionsPinned && route === "chat") return;
      cancelHoverIntent();
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (activeSubmenuRef.current !== null || submenuExitInFlightRef.current) {
        requestSubmenuTransition(group, true);
        return;
      }
      finalizeSubmenuOpen(group);
    },
    [
      canHover,
      cancelHoverIntent,
      finalizeSubmenuOpen,
      requestSubmenuTransition,
      route,
      sessionsPinned,
    ],
  );

  const commitDockHover = useCallback(
    (group: DockGroup) => {
      cancelHoverIntent();
      if (hoveredDockRef.current !== group) {
        hoveredDockRef.current = group;
        setHoveredDockItem(group);
      }
      scheduleSubmenuOpen(group);
    },
    [cancelHoverIntent, scheduleSubmenuOpen],
  );

  const handleSubmenuExitComplete = useCallback(() => {
    if (!submenuExitInFlightRef.current) return;
    submenuExitInFlightRef.current = false;
    const pending = pendingSubmenuRef.current;
    pendingSubmenuRef.current = null;
    if (!pending) return;
    if (!canHover()) return;
    if (pending.requireHover && hoveredDockRef.current !== pending.group) return;
    if (pending.group === "chat" && sessionsPinned && route === "chat") return;
    finalizeSubmenuOpen(pending.group);
  }, [canHover, finalizeSubmenuOpen, route, sessionsPinned]);

  const isPointerInsideMenus = useCallback(() => {
    const pt = lastPointerRef.current;
    const isInside = (el: HTMLElement | null | undefined): boolean => {
      if (!el) return false;
      if (pt) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) {
          return true;
        }
      }
      return false;
    };
    if (isInside(popoverRef.current)) return true;
    if (isInside(chatSurfaceRef.current)) return true;
    if (isInside(folderFlyoutRef.current)) return true;
    const activeGroup = activeSubmenuRef.current;
    if (activeGroup && isInside(dockBtnRefs.current[activeGroup])) return true;
    if (Object.values(dockBtnRefs.current).some((btn) => isInside(btn))) return true;
    return false;
  }, []);

  const scheduleSubmenuClose = useCallback(() => {
    if (!canHover()) return;
    cancelHoverIntent();
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    const attemptClose = () => {
      closeTimerRef.current = null;
      // Wait for theme view transitions to settle before evaluating real pointer exit.
      if (document.documentElement.dataset.themeTransition === "reveal") {
        closeTimerRef.current = window.setTimeout(attemptClose, CLOSE_GRACE_MS);
        return;
      }
      if (isPointerInsideMenus()) return;
      closeAllSubmenus();
    };
    closeTimerRef.current = window.setTimeout(attemptClose, CLOSE_GRACE_MS);
  }, [canHover, cancelHoverIntent, closeAllSubmenus, isPointerInsideMenus]);

  const cancelSubmenuClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openFlyoutNow = useCallback((folder: WatchedFolder, rowEl: HTMLElement) => {
    const popRect = popoverRef.current?.getBoundingClientRect();
    const anchorRect = captureMorphRect(rowEl, 8);
    if (!anchorRect) return;
    const maxHeight = Math.max(180, window.innerHeight - 32);
    const originRight = popRect?.right ?? anchorRect.left + anchorRect.width;
    pendingFlyoutRef.current = null;
    flyoutExitInFlightRef.current = false;
    setHoveredSubmenu({ folder, anchorRect, originRight, maxHeight });
  }, []);

  const scheduleFlyoutOpen = useCallback(
    (folder: WatchedFolder, rowEl: HTMLElement | null) => {
      if (!isFloatingDock || !canHover() || treeQuery.trim()) return;
      clearFlyoutTimers();
      const current = hoveredSubmenuRef.current;
      if (!folder.children?.length || !rowEl) {
        pendingFlyoutRef.current = null;
        beginFlyoutExit();
        return;
      }
      if (current?.folder.id === folder.id) {
        openFlyoutNow(folder, rowEl);
        return;
      }
      if (flyoutExitInFlightRef.current) {
        pendingFlyoutRef.current = { folder, rowEl };
        return;
      }
      if (current !== null) {
        pendingFlyoutRef.current = { folder, rowEl };
        flyoutExitInFlightRef.current = true;
        setHoveredSubmenu(null);
        return;
      }
      flyoutOpenTimerRef.current = window.setTimeout(() => {
        flyoutOpenTimerRef.current = null;
        if (hoveredFolderRowRef.current !== rowEl) return;
        openFlyoutNow(folder, rowEl);
      }, 80);
    },
    [beginFlyoutExit, canHover, clearFlyoutTimers, isFloatingDock, openFlyoutNow, treeQuery],
  );

  const handleFlyoutExitComplete = useCallback(() => {
    if (!flyoutExitInFlightRef.current) return;
    flyoutExitInFlightRef.current = false;
    const pending = pendingFlyoutRef.current;
    pendingFlyoutRef.current = null;
    if (!pending) return;
    if (activeSubmenuRef.current !== "library") return;
    if (hoveredFolderRowRef.current !== pending.rowEl) return;
    if (!pending.rowEl.isConnected) return;
    if (treeQuery.trim()) return;
    if (!pending.folder.children?.length) return;
    openFlyoutNow(pending.folder, pending.rowEl);
  }, [openFlyoutNow, treeQuery]);

  const scheduleFlyoutClose = useCallback(() => {
    if (flyoutOpenTimerRef.current !== null) {
      window.clearTimeout(flyoutOpenTimerRef.current);
      flyoutOpenTimerRef.current = null;
    }
    if (flyoutCloseTimerRef.current !== null) window.clearTimeout(flyoutCloseTimerRef.current);
    const attemptFlyoutClose = () => {
      flyoutCloseTimerRef.current = null;
      if (document.documentElement.dataset.themeTransition === "reveal") {
        flyoutCloseTimerRef.current = window.setTimeout(attemptFlyoutClose, 160);
        return;
      }
      const pt = lastPointerRef.current;
      const flyout = folderFlyoutRef.current;
      if (pt && flyout) {
        const r = flyout.getBoundingClientRect();
        if (pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) return;
      }
      pendingFlyoutRef.current = null;
      beginFlyoutExit();
    };
    flyoutCloseTimerRef.current = window.setTimeout(attemptFlyoutClose, 160);
  }, [beginFlyoutExit]);

  const cancelFlyoutClose = useCallback(() => {
    if (flyoutCloseTimerRef.current !== null) {
      window.clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
  }, []);

  // Bridge global `[` shortcut to open/close the combined Library/Browse submenu on desktop
  useEffect(() => {
    if (!isFloatingDock) return;
    if (expanded && activeSubmenuRef.current !== "library") {
      requestSubmenuTransition("library", false);
    } else if (!expanded) {
      if (pendingSubmenuRef.current?.group === "library") {
        pendingSubmenuRef.current = null;
      }
      if (activeSubmenuRef.current === "library") {
        pendingSubmenuRef.current = null;
        submenuExitInFlightRef.current = true;
        clearFlyoutTimers();
        pendingFlyoutRef.current = null;
        beginFlyoutExit();
        setActiveSubmenu(null);
      }
    }
  }, [beginFlyoutExit, clearFlyoutTimers, expanded, isFloatingDock, requestSubmenuTransition]);

  useEffect(() => {
    if (!activeSubmenu || !isFloatingDock) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        chatSurfaceRef.current?.contains(target) ||
        folderFlyoutRef.current?.contains(target) ||
        Object.values(dockBtnRefs.current).some((btn) => btn?.contains(target))
      ) {
        return;
      }
      closeAllSubmenus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAllSubmenus();
    };
    const onResize = () => {
      const origin = measureOrigin(activeSubmenu);
      if (origin) setSubmenuOrigin(origin);
      pendingFlyoutRef.current = null;
      beginFlyoutExit();
    };
    const onMove = (event: PointerEvent) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
      if (!isPointerInsideMenus()) {
        if (closeTimerRef.current === null) {
          scheduleSubmenuClose();
        }
      } else {
        cancelSubmenuClose();
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [
    activeSubmenu,
    beginFlyoutExit,
    cancelSubmenuClose,
    closeAllSubmenus,
    isFloatingDock,
    isPointerInsideMenus,
    measureOrigin,
    scheduleSubmenuClose,
  ]);

  useEffect(() => {
    if (activeSubmenu !== "library") {
      setTreeQuery("");
      pendingFlyoutRef.current = null;
      clearFlyoutTimers();
      beginFlyoutExit();
    }
  }, [activeSubmenu, beginFlyoutExit, clearFlyoutTimers]);

  useEffect(() => {
    if (treeMode !== "folders") {
      pendingFlyoutRef.current = null;
      clearFlyoutTimers();
      beginFlyoutExit();
    }
  }, [beginFlyoutExit, clearFlyoutTimers, treeMode]);

  useEffect(() => {
    if (!isChatPinned || activeSubmenu !== "chat") return;
    pendingSubmenuRef.current = null;
    clearTimers();
    setActiveSubmenu(null);
  }, [activeSubmenu, clearTimers, isChatPinned]);

  useEffect(() => () => {
    clearTimers();
    clearFlyoutTimers();
  }, [clearFlyoutTimers, clearTimers]);

  const pickClosestDockItem = useCallback((clientY: number): DockGroup | null => {
    let closest: DockGroup | null = null;
    let closestDist = Number.POSITIVE_INFINITY;
    for (const item of DESKTOP_DOCK_ITEMS) {
      const btn = dockBtnRefs.current[item.id];
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;
      const dist = Math.abs(clientY - centerY);
      if (dist < closestDist) {
        closestDist = dist;
        closest = item.id;
      }
    }
    return closest;
  }, []);

  const handleDockNavPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!canHover()) return;
      const next = pickClosestDockItem(clientY);
      if (!next) {
        cancelHoverIntent();
        return;
      }
      if (next === hoveredDockRef.current) {
        cancelHoverIntent();
        return;
      }
      const origin = intentOriginRef.current;
      if (intentCandidateRef.current === next && origin) {
        const distance = Math.hypot(clientX - origin.x, clientY - origin.y);
        if (distance <= HOVER_INTENT_MOVE_TOLERANCE_PX) return;
        intentOriginRef.current = { x: clientX, y: clientY };
        if (intentTimerRef.current !== null) window.clearTimeout(intentTimerRef.current);
      } else {
        intentCandidateRef.current = next;
        intentOriginRef.current = { x: clientX, y: clientY };
        if (intentTimerRef.current !== null) window.clearTimeout(intentTimerRef.current);
      }
      intentTimerRef.current = window.setTimeout(() => {
        intentTimerRef.current = null;
        if (intentCandidateRef.current !== next) return;
        intentCandidateRef.current = null;
        intentOriginRef.current = null;
        commitDockHover(next);
      }, HOVER_INTENT_DWELL_MS);
    },
    [canHover, cancelHoverIntent, commitDockHover, pickClosestDockItem],
  );

  const handleDockNavPointerLeave = useCallback(() => {
    cancelHoverIntent();
    hoveredDockRef.current = null;
    setHoveredDockItem(null);
    scheduleSubmenuClose();
  }, [cancelHoverIntent, scheduleSubmenuClose]);

  const normalizedTreeQuery = treeQuery.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    if (!normalizedTreeQuery) return folders;
    return folders
      .map((folder) => {
        const parentMatch = folder.name.toLowerCase().includes(normalizedTreeQuery);
        const children = (folder.children ?? []).filter((child) =>
          child.name.toLowerCase().includes(normalizedTreeQuery),
        );
        if (parentMatch) return folder;
        if (children.length > 0) return { ...folder, children };
        return null;
      })
      .filter((item): item is WatchedFolder => item !== null);
  }, [folders, normalizedTreeQuery]);

  const visibleTags = useMemo(() => {
    if (!normalizedTreeQuery) return tags;
    return tags.filter((tag) => tag.name.toLowerCase().includes(normalizedTreeQuery));
  }, [tags, normalizedTreeQuery]);

  const navigateFromSubmenu = useCallback(
    (targetRoute: NavRoute) => {
      const fromRect =
        isFloatingDock && targetRoute !== route
          ? captureMorphRect(popoverRef.current, 20)
          : null;
      dismissAllSubmenusForNavigation();
      onNavigate(targetRoute, fromRect);
    },
    [dismissAllSubmenusForNavigation, isFloatingDock, onNavigate, route],
  );

  const handleDockClick = useCallback(
    (group: DockGroup, defaultRoute: NavRoute) => {
      cancelHoverIntent();
      if (group === "chat") {
        const fromRect =
          isFloatingDock && route !== "chat"
            ? (activeSubmenu === "chat"
                ? (captureMorphRect(chatSurfaceRef.current, 20) ??
                  captureMorphRect(dockBtnRefs.current.chat ?? null, 13))
                : captureMorphRect(dockBtnRefs.current.chat ?? null, 13))
            : null;
        if (isFloatingDock && !sessionsPinned) dismissAllSubmenusForNavigation();
        onCreateNewChat(fromRect);
        return;
      }

      if (defaultRoute === route) {
        dismissAllSubmenusForNavigation();
        return;
      }

      const fromRect = isFloatingDock
        ? (activeSubmenu === group
            ? captureMorphRect(popoverRef.current, 20)
            : captureMorphRect(dockBtnRefs.current[group] ?? null, 13))
        : null;
      dismissAllSubmenusForNavigation();
      onNavigate(defaultRoute, fromRect);
    },
    [
      activeSubmenu,
      cancelHoverIntent,
      dismissAllSubmenusForNavigation,
      isFloatingDock,
      onCreateNewChat,
      onNavigate,
      route,
      sessionsPinned,
    ],
  );

  const handleSelectFolderItem = (path: string | null) => {
    onSelectTag(null);
    onSelectFolder(path);
    navigateFromSubmenu("library");
  };

  const handleSelectTagItem = (tagName: string | null) => {
    onSelectFolder(null);
    onSelectTag(tagName);
    navigateFromSubmenu("library");
  };

  const renderTreeBody = (isFloating: boolean) => (
    <>
      {isFloating && (
        <>
          <div className="folders-pane-head">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span className="dock-sub-title">Library</span>
              <span className="count-chip">{counts.library}</span>
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              {hasActiveFilter && (
                <button
                  type="button"
                  className="tree-clear-btn pressable"
                  onClick={() => {
                    onSelectFolder(null);
                    onSelectTag(null);
                  }}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="btn--icon-sm pressable tree-close-btn"
                aria-label="Close library menu"
                onClick={closeAllSubmenus}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="dock-views-strip" role="group" aria-label="Library views">
            {(
              [
                ["library", "All Files", LayoutGrid],
                ["timeline", "Timeline", CalendarDays],
                ["links", "Links", Network],
              ] as Array<[NavRoute, string, typeof LayoutGrid]>
            ).map(([viewRoute, label, Icon]) => (
              <button
                key={viewRoute}
                type="button"
                className={`dock-view-pill pressable${route === viewRoute ? " dock-view-pill--active" : ""}`}
                onClick={() => navigateFromSubmenu(viewRoute)}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {!isFloating && (
        <div className="folders-pane-head">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, fontSize: "0.9375rem" }}>Shelf</span>
            <span className="count-chip">{counts.library}</span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              className="tree-clear-btn pressable"
              onClick={() => {
                onSelectFolder(null);
                onSelectTag(null);
              }}
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div style={{ padding: "0 10px 8px", display: "flex", flexDirection: "column", gap: 7 }}>
        <SegmentedControl
          id={isFloating ? "rail-tree-mode-float" : "rail-tree-mode-drawer"}
          ariaLabel="Browse by folders or tags"
          value={treeMode}
          onChange={setTreeMode}
          fullWidth
          highlightMode={isFloating ? "inline" : "spring"}
          options={[
            { value: "folders", label: "Folders" },
            { value: "tags", label: "Tags" },
          ]}
        />

        <label className="tree-search-wrap">
          <Search size={13} className="muted" aria-hidden="true" />
          <input
            type="search"
            value={treeQuery}
            onChange={(event) => setTreeQuery(event.target.value)}
            placeholder={treeMode === "folders" ? "Filter folders…" : "Filter tags…"}
            aria-label={treeMode === "folders" ? "Filter watched folders" : "Filter library tags"}
          />
        </label>
      </div>

      <div className="folders-pane-scroll shelf-scroll">
        {treeMode === "folders" ? (
          <div className="tree-list" role="tree" aria-label="Watched folders">
            {!normalizedTreeQuery && (
              <button
                type="button"
                className={`tree-row${selectedFolder === null && selectedTag === null ? " tree-row--active" : ""}`}
                onClick={() => handleSelectFolderItem(null)}
              >
                <span className="tree-label">
                  <FolderOpen size={14} aria-hidden="true" />
                  <span className="truncate">All Watched</span>
                </span>
                <span className="count-chip">{counts.library}</span>
              </button>
            )}

            {visibleFolders.length === 0 ? (
              <p className="muted" style={{ fontSize: "0.75rem", padding: "8px 10px" }}>
                No folders match “{treeQuery.trim()}”.
              </p>
            ) : (
              visibleFolders.map((folder) => {
                const isOpen = normalizedTreeQuery ? true : (openGroups[folder.id] ?? false);
                const hasChildren = Boolean(folder.children?.length);
                const isActive = selectedFolder === folder.path;
                const isFlyoutOpen = isFloating && hoveredSubmenu?.folder.id === folder.id;
                return (
                  <div
                    key={folder.id}
                    onPointerEnter={
                      isFloating
                        ? (event) => {
                            hoveredFolderRowRef.current = event.currentTarget;
                            scheduleFlyoutOpen(folder, event.currentTarget);
                          }
                        : undefined
                    }
                    onPointerLeave={
                      isFloating
                        ? (event) => {
                            if (hoveredFolderRowRef.current !== event.currentTarget) return;
                            hoveredFolderRowRef.current = null;
                            scheduleFlyoutClose();
                          }
                        : undefined
                    }
                  >
                    <div className="tree-parent-row">
                      {!isFloating &&
                        (hasChildren ? (
                          <button
                            type="button"
                            className="tree-chevron-btn"
                            aria-label={isOpen ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                            onClick={() =>
                              setOpenGroups((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }))
                            }
                          >
                            {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          </button>
                        ) : (
                          <span style={{ width: 18, flexShrink: 0 }} />
                        ))}
                      <button
                        type="button"
                        className={`tree-row${isActive ? " tree-row--active" : ""}${isFlyoutOpen ? " tree-row--submenu-open" : ""}`}
                        onClick={() => handleSelectFolderItem(folder.path)}
                      >
                        <span className="tree-label">
                          <Folder size={14} aria-hidden="true" />
                          <span className="truncate">{folder.name}</span>
                        </span>
                        <span className="tree-row-end">
                          <span className="count-chip">{folder.file_count}</span>
                          {isFloating && hasChildren && !normalizedTreeQuery && (
                            <ChevronRight size={12} className="tree-submenu-caret" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {hasChildren && isOpen && (!isFloating || Boolean(normalizedTreeQuery)) && (
                        <motion.div
                          key={`${folder.id}-children`}
                          className="tree-children-wrap"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                        >
                          <div className="tree-children">
                            {folder.children?.map((child) => (
                              <button
                                key={child.id}
                                type="button"
                                className={`tree-row tree-child-row${selectedFolder === child.path ? " tree-row--active" : ""}`}
                                onClick={() => handleSelectFolderItem(child.path)}
                              >
                                <span className="tree-label">
                                  {child.privacy === "excluded" ? (
                                    <FolderLock size={13} aria-hidden="true" />
                                  ) : (
                                    <Folder size={13} aria-hidden="true" />
                                  )}
                                  <span className="truncate">{child.name}</span>
                                </span>
                                <span className="count-chip">{child.file_count}</span>
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="tree-list" aria-label="Library tags">
            {visibleTags.length === 0 ? (
              <p className="muted" style={{ fontSize: "0.75rem", padding: "8px 10px" }}>
                {tags.length === 0 ? "No tags indexed yet." : `No tags match “${treeQuery.trim()}”.`}
              </p>
            ) : (
              visibleTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  className={`tree-row${selectedTag === tag.name ? " tree-row--active" : ""}`}
                  onClick={() => handleSelectTagItem(tag.name)}
                >
                  <span className="tree-label">
                    {tag.source === "ai" ? (
                      <Sparkles size={13} aria-hidden="true" />
                    ) : (
                      <Hash size={13} aria-hidden="true" />
                    )}
                    <span className="truncate">{tag.name}</span>
                  </span>
                  <span className="count-chip">{tag.count}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {isFloating && (
        <div className="folders-popover-foot">
          <span className="muted" style={{ fontSize: "0.6875rem" }}>
            Browse with <kbd className="kbd">[</kbd>
          </span>
          <span className="muted" style={{ fontSize: "0.6875rem" }}>
            <kbd className="kbd">Esc</kbd> to close
          </span>
        </div>
      )}
    </>
  );

  const renderDesktopSubmenuContent = () => {
    if (!activeSubmenu) return null;
    if (activeSubmenu === "library") return renderTreeBody(true);
    if (activeSubmenu === "search") {
      return (
        <SearchSubmenu
          data={navPreviews.search as SearchPreview}
          isActive={route === "search"}
          onOpenSearch={() => navigateFromSubmenu("search")}
          onOpenCommand={() => {
            closeAllSubmenus();
            onOpenCommand();
          }}
        />
      );
    }
    if (activeSubmenu === "manage") {
      return (
        <ManageWidget
          isActive={route === "manage"}
          preview={navPreviews.manage as ManagePreview}
          onOpenManage={() => navigateFromSubmenu("manage")}
        />
      );
    }
    return (
      <SettingsSubmenu
        isActive={route === "settings"}
        indexedPct={indexedPct}
        indexedCount={counts.indexed}
        totalCount={counts.library}
        dotColor={dotColor}
        connectionDetail={connectionDetail}
        themePref={themePref}
        onThemeChange={onThemeChange}
        dataSource={dataSource}
        onDataSourceChange={onDataSourceChange}
        summary={navPreviews.settings as SettingsPreview}
        onOpenSettings={() => navigateFromSubmenu("settings")}
      />
    );
  };

  const renderSessionsSurfaceContent = () => {
    const captureSurfaceRect = () =>
      route !== "chat" ? captureMorphRect(chatSurfaceRef.current, 20) : null;
    return (
      <SessionsSubmenu
        sessions={chatSessions}
        activeSessionId={activeChatSessionId}
        pinned={sessionsPinned}
        onTogglePinned={() => {
          const nextPinned = !sessionsPinned;
          const fromRect = nextPinned && route !== "chat" ? captureSurfaceRect() : null;
          onToggleSessionsPinned();
          if (nextPinned && route !== "chat") {
            onSelectChatSession(
              activeChatSessionId ?? chatSessions[0]?.id ?? "",
              fromRect,
            );
          }
        }}
        onSelectSession={(sessionId) => {
          const fromRect = captureSurfaceRect();
          if (route !== "chat" && !sessionsPinned) dismissAllSubmenusForNavigation();
          onSelectChatSession(sessionId, fromRect);
        }}
        onCreateSession={() => {
          const fromRect = captureSurfaceRect();
          if (route !== "chat" && !sessionsPinned) dismissAllSubmenusForNavigation();
          onCreateNewChat(fromRect);
        }}
        onTogglePinSession={onTogglePinChatSession}
        onDeleteSession={onDeleteChatSession}
      />
    );
  };

  const submenuWidth = activeSubmenu === "library" ? 276 : 272;
  const chatSurfaceOpen = isFloatingDock && (isChatPinned || activeSubmenu === "chat");
  const chatAnchorRect =
    (activeSubmenu === "chat" ? submenuOrigin?.anchorRect : null) ??
    captureMorphRect(chatAnchorRef?.current ?? dockBtnRefs.current.chat ?? null, 13);
  const chatDockRight =
    submenuOrigin?.dockRight ?? railRef.current?.getBoundingClientRect().right ?? null;
  const activeDockGroup: DockGroup | null =
    DESKTOP_DOCK_ITEMS.find((item) => item.routes.includes(route))?.id ?? null;
  const expandedDockGroup: DockGroup | null = isFloatingDock
    ? (hoveredDockItem ?? activeSubmenu ?? null)
    : null;
  const isLensOnActive =
    expandedDockGroup !== null && expandedDockGroup === activeDockGroup;
  const reducedMotion = prefersReducedMotion();
  const lensFlowTransition = reducedMotion ? INSTANT_TRANSITION : DOCK_FLOW_SPRING;
  const glyphTransition = reducedMotion ? INSTANT_TRANSITION : DOCK_GLYPH_SPRING;

  const [lensCenterY, setLensCenterY] = useState<number>(() =>
    fallbackDockCenterY(activeDockGroup),
  );
  const [activeAnchorY, setActiveAnchorY] = useState<number>(() =>
    fallbackDockCenterY(activeDockGroup),
  );

  useLayoutEffect(() => {
    if (!isFloatingDock) return;
    if (expandedDockGroup) {
      const btn = dockBtnRefs.current[expandedDockGroup];
      const nextY = btn
        ? btn.offsetTop + btn.offsetHeight / 2
        : fallbackDockCenterY(expandedDockGroup);
      setLensCenterY((prev) => (Math.abs(prev - nextY) > 0.5 ? nextY : prev));
    } else if (activeDockGroup) {
      const btn = dockBtnRefs.current[activeDockGroup];
      const nextY = btn
        ? btn.offsetTop + btn.offsetHeight / 2
        : fallbackDockCenterY(activeDockGroup);
      setLensCenterY((prev) => (Math.abs(prev - nextY) > 0.5 ? nextY : prev));
    }
    if (activeDockGroup) {
      const btn = dockBtnRefs.current[activeDockGroup];
      const nextY = btn
        ? btn.offsetTop + btn.offsetHeight / 2
        : fallbackDockCenterY(activeDockGroup);
      setActiveAnchorY((prev) => (Math.abs(prev - nextY) > 0.5 ? nextY : prev));
    }
  }, [isFloatingDock, expandedDockGroup, activeDockGroup]);

  return (
    <aside
      ref={railRef}
      className={`left-rail-shell${isFloatingDock ? " left-rail-shell--dock" : ""}${expanded && !isFloatingDock ? " left-rail-shell--expanded" : ""}`}
      aria-label="Workspace navigation"
    >
      <div
        className={`icon-strip${isFloatingDock ? " icon-strip--dock" : ""}`}
        onPointerEnter={
          isFloatingDock
            ? (event) => handleDockNavPointer(event.clientX, event.clientY)
            : undefined
        }
        onPointerMove={
          isFloatingDock
            ? (event) => handleDockNavPointer(event.clientX, event.clientY)
            : undefined
        }
        onPointerLeave={isFloatingDock ? handleDockNavPointerLeave : undefined}
      >
        {!isFloatingDock && (
          <div className="icon-strip-top">
            <Tooltip content="Shelf — Go to Chat" side="top">
              <button
                type="button"
                className="brand-icon-btn pressable"
                aria-label="Shelf home"
                onClick={() => {
                  closeAllSubmenus();
                  onNavigate("chat");
                }}
              >
                <BrandMark size={30} />
              </button>
            </Tooltip>
          </div>
        )}

        {isFloatingDock ? (
          <nav
            ref={dockNavRef}
            className="icon-strip-nav icon-strip-nav--dock"
            aria-label="Primary views"
          >
            <motion.span
              aria-hidden="true"
              className="rail-dock-active-anchor"
              initial={false}
              animate={{
                y: activeAnchorY,
                opacity: activeDockGroup && !isLensOnActive ? 1 : 0,
                scale: activeDockGroup && !isLensOnActive ? 1 : 0.88,
              }}
              transition={lensFlowTransition}
            />
            <motion.span
              aria-hidden="true"
              className={`rail-dock-lens rail-dock-lens--flowing${isLensOnActive ? " rail-dock-lens--active" : ""}`}
              initial={false}
              animate={{
                y: lensCenterY,
                opacity: expandedDockGroup ? 1 : 0,
                scale: expandedDockGroup ? 1 : 0.9,
              }}
              transition={lensFlowTransition}
            />
            {DESKTOP_DOCK_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.routes.includes(route);
              const previewing = activeSubmenu === item.id;
              const isExpanded = expandedDockGroup === item.id;
              const hasAttentionDot =
                (item.id === "library" && hasActiveFilter) ||
                (item.id === "manage" && counts.manage > 0);
              const ariaLabel =
                item.id === "library" && hasActiveFilter
                  ? "Library (filter active)"
                  : item.label;

              return (
                <button
                  key={item.id}
                  ref={(node) => {
                    dockBtnRefs.current[item.id] = node;
                    if (item.id === "chat" && chatAnchorRef) {
                      (chatAnchorRef as { current: HTMLButtonElement | null }).current = node;
                    }
                  }}
                  type="button"
                  className={`rail-icon-btn rail-icon-btn--dock${active ? " rail-icon-btn--active" : ""}${previewing ? " rail-icon-btn--previewing" : ""}${isExpanded ? " rail-icon-btn--expanded" : ""}`}
                  aria-label={ariaLabel}
                  aria-current={active ? "page" : undefined}
                  aria-expanded={previewing}
                  onFocus={() => {
                    item.routes.forEach((route) => prefetchRoute(route));
                    commitDockHover(item.id);
                  }}
                  onPointerEnter={() => {
                    item.routes.forEach((route) => prefetchRoute(route));
                  }}
                  onBlur={(event) => {
                    const next = event.relatedTarget as Node | null;
                    if (
                      next &&
                      (dockNavRef.current?.contains(next) ||
                        popoverRef.current?.contains(next) ||
                        chatSurfaceRef.current?.contains(next) ||
                        folderFlyoutRef.current?.contains(next))
                    ) {
                      return;
                    }
                    cancelHoverIntent();
                    hoveredDockRef.current = null;
                    setHoveredDockItem(null);
                    scheduleSubmenuClose();
                  }}
                  onClick={() => handleDockClick(item.id, item.defaultRoute)}
                >
                  <motion.span
                    aria-hidden="true"
                    className="rail-dock-glyph"
                    initial={false}
                    animate={{
                      y: isExpanded ? -6 : 0,
                      scale: isExpanded ? 1.04 : 1,
                    }}
                    transition={glyphTransition}
                  >
                    <Icon size={20} strokeWidth={isExpanded || active ? 2 : 1.9} />
                  </motion.span>
                  <motion.span
                    aria-hidden="true"
                    className="rail-dock-label"
                    initial={false}
                    animate={{
                      opacity: isExpanded ? 1 : 0,
                      y: isExpanded ? 12 : 6,
                      scale: isExpanded ? 1 : 0.86,
                    }}
                    transition={glyphTransition}
                  >
                    {item.label}
                  </motion.span>
                  {hasAttentionDot && !active && (
                    <span
                      className={`rail-icon-dot${isExpanded ? " rail-icon-dot--expanded" : ""}`}
                      aria-hidden="true"
                    />
                  )}
                  {item.id === "settings" && (
                    <span
                      className={`rail-status-dot${isExpanded ? " rail-status-dot--expanded" : ""}`}
                      style={{ background: dotColor }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <>
            <nav className="icon-strip-nav" aria-label="Primary views">
              {MOBILE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <Tooltip key={item.id} content={item.label}>
                    <button
                      type="button"
                      className={`rail-icon-btn${active ? " rail-icon-btn--active" : ""}`}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      onPointerEnter={() => prefetchRoute(item.id)}
                      onFocus={() => prefetchRoute(item.id)}
                      onClick={() =>
                        item.id === "chat" ? onCreateNewChat(null) : onNavigate(item.id)
                      }
                    >
                      {active && (
                        <motion.span
                          layoutId="shelf-icon-active-pill-mobile"
                          className="rail-icon-bg"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                      <Icon size={19} strokeWidth={1.9} aria-hidden="true" style={{ position: "relative", zIndex: 1 }} />
                    </button>
                  </Tooltip>
                );
              })}
            </nav>

            <div className="icon-strip-bottom">
              <Tooltip content="Quick jump (⌘K) · Shortcuts (?)">
                <button
                  type="button"
                  className="rail-icon-btn pressable"
                  aria-label="Open command palette"
                  onClick={onOpenCommand}
                >
                  <Command size={16} />
                </button>
              </Tooltip>

              <Tooltip content={expanded ? "Close folders" : "Folders & tags"}>
                <button
                  type="button"
                  className={`rail-icon-btn pressable${expanded ? " rail-icon-btn--subtle" : ""}`}
                  aria-label={expanded ? "Close folders panel" : "Open folders panel"}
                  onClick={onToggleExpanded}
                >
                  {expanded ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
                </button>
              </Tooltip>

              <Tooltip content={`Theme & index (${indexedPct}%)`}>
                <button
                  ref={statusBtnRef}
                  type="button"
                  className={`rail-icon-btn pressable${drawerStatusOpen ? " rail-icon-btn--subtle" : ""}`}
                  aria-label="Open theme and index controls"
                  onClick={() => setDrawerStatusOpen((prev) => !prev)}
                >
                  <ShieldCheck size={17} style={{ color: dotColor }} />
                </button>
              </Tooltip>
            </div>
          </>
        )}
      </div>

      {/* Mobile Drawer inline Folders | Tags column */}
      {!isFloatingDock && expanded && (
        <div className="folders-pane folders-pane--drawer">
          <div className="folders-pane-inner">{renderTreeBody(false)}</div>
        </div>
      )}

      {/* Mobile Drawer inline Theme / Mode / Index modal */}
      {!isFloatingDock && drawerStatusOpen && typeof document !== "undefined" &&
        createPortal(
          <div
            className="drawer-backdrop"
            style={{ zIndex: 900, display: "grid", placeItems: "center" }}
            onClick={() => setDrawerStatusOpen(false)}
          >
            <div
              className="popover-surface"
              style={{ width: 280, padding: 14, position: "relative" }}
              onClick={(event) => event.stopPropagation()}
            >
              <SettingsSubmenu
                isActive={route === "settings"}
                indexedPct={indexedPct}
                indexedCount={counts.indexed}
                totalCount={counts.library}
                dotColor={dotColor}
                connectionDetail={connectionDetail}
                themePref={themePref}
                onThemeChange={onThemeChange}
                dataSource={dataSource}
                onDataSourceChange={onDataSourceChange}
                summary={navPreviews.settings as SettingsPreview}
                onOpenSettings={() => {
                  setDrawerStatusOpen(false);
                  onNavigate("settings");
                }}
              />
            </div>
          </div>,
          document.body,
        )}

      {/* Desktop: Single unified Origin-Morph submenu portal + Library folder flyout */}
      {isFloatingDock &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <SessionsSurface
              open={chatSurfaceOpen}
              mode={isChatPinned ? "pinned" : "hover"}
              dismissKey={submenuDismissKey}
              anchorRect={chatAnchorRect}
              dockRight={chatDockRight}
              surfaceRef={chatSurfaceRef}
              onExitComplete={handleSubmenuExitComplete}
              onPointerEnter={cancelSubmenuClose}
              onPointerLeave={() => {
                if (isChatPinned) return;
                scheduleFlyoutClose();
                scheduleSubmenuClose();
              }}
            >
              {renderSessionsSurfaceContent()}
            </SessionsSurface>

            <OriginMorphPopover
              open={activeSubmenu !== null && activeSubmenu !== "chat"}
              surfaceKey={`dock-submenu-${activeSubmenu ?? "none"}`}
              dismissKey={submenuDismissKey}
              anchorRect={submenuOrigin?.anchorRect ?? null}
              originRight={submenuOrigin?.dockRight}
              targetWidth={submenuWidth}
              targetRadius={20}
              gap={16}
              maxHeight={submenuOrigin?.maxHeight ?? 540}
              zIndex={845}
              className={`dock-submenu-card${activeSubmenu === "library" ? " folders-morph-card" : ""}`}
              role="dialog"
              ariaLabel={`${activeSubmenu ?? "Dock"} menu`}
              popoverRef={popoverRef}
              onExitComplete={handleSubmenuExitComplete}
              onPointerEnter={cancelSubmenuClose}
              onPointerLeave={() => {
                scheduleFlyoutClose();
                scheduleSubmenuClose();
              }}
            >
              {renderDesktopSubmenuContent()}
            </OriginMorphPopover>

            <OriginMorphPopover
              open={Boolean(activeSubmenu === "library" && hoveredSubmenu && hoveredSubmenu.folder.children)}
              surfaceKey={`subfolder-${hoveredSubmenu?.folder.id ?? "none"}`}
              dismissKey={submenuDismissKey}
              anchorRect={hoveredSubmenu?.anchorRect ?? null}
              originRight={hoveredSubmenu?.originRight}
              targetWidth={228}
              targetRadius={16}
              gap={8}
              maxHeight={hoveredSubmenu?.maxHeight ?? 360}
              zIndex={855}
              className="submenu-morph-card"
              role="menu"
              ariaLabel={`${hoveredSubmenu?.folder.name ?? "Folder"} subfolders`}
              popoverRef={folderFlyoutRef}
              onExitComplete={handleFlyoutExitComplete}
              onPointerEnter={() => {
                cancelSubmenuClose();
                cancelFlyoutClose();
              }}
              onPointerLeave={() => {
                scheduleFlyoutClose();
                scheduleSubmenuClose();
              }}
            >
              {hoveredSubmenu?.folder.children && (
                <div className="tree-submenu-inner">
                  <div className="tree-submenu-head">
                    <span className="truncate" style={{ fontWeight: 600, fontSize: "0.78125rem" }}>
                      {hoveredSubmenu.folder.name}
                    </span>
                    <span className="count-chip">{hoveredSubmenu.folder.children.length}</span>
                  </div>
                  <div className="tree-submenu-list shelf-scroll">
                    {hoveredSubmenu.folder.children.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        role="menuitem"
                        className={`tree-row${selectedFolder === child.path ? " tree-row--active" : ""}`}
                        onClick={() => handleSelectFolderItem(child.path)}
                      >
                        <span className="tree-label">
                          {child.privacy === "excluded" ? (
                            <FolderLock size={13} aria-hidden="true" />
                          ) : (
                            <Folder size={13} aria-hidden="true" />
                          )}
                          <span className="truncate">{child.name}</span>
                        </span>
                        <span className="count-chip">{child.file_count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </OriginMorphPopover>
          </>,
          document.body,
        )}
    </aside>
  );
}
