import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  buildRoutePath,
  parseQueryString,
  readCurrentRoute,
  syncBrowserUrl,
  updateQueryString,
  type AppLocationState,
  type QueryPatch,
} from "../lib/appRoutes";
import type { NavRoute } from "../types";

export type NavigationSource = "initial" | "navigate" | "popstate" | "replace";

export interface NavigateOptions {
  chatSessionId?: string | null;
  replace?: boolean;
  search?: string;
}

export interface QueryUpdateOptions {
  replace?: boolean;
}

export interface WorkspaceContextValue extends AppLocationState {
  canonicalPath: string;
  lastNavigationSource: NavigationSource;
  /** Incrementing token emitted for every resolved location change (including popstate). */
  navigationSeq: number;
  searchParams: URLSearchParams;
  query: Record<string, string>;
  navigate: (nextRoute: NavRoute, options?: NavigateOptions) => void;
  updateQueryParams: (patch: QueryPatch, options?: QueryUpdateOptions) => void;
  openChatSession: (sessionId: string | null, options?: { replace?: boolean }) => void;
  syncChatSessionInUrl: (sessionId: string | null, options?: { replace?: boolean }) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

interface LocationSnapshot extends AppLocationState {
  source: NavigationSource;
  seq: number;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [locationState, setLocationState] = useState<LocationSnapshot>(() => {
    const initial = readCurrentRoute();
    return {
      route: initial.route,
      chatSessionId: initial.chatSessionId,
      search: initial.search,
      requestedPath: initial.requestedPath,
      source: "initial",
      seq: 0,
    };
  });

  // Normalize initial URL (unknown paths, /home, trailing slashes, legacy #/... hashes).
  useEffect(() => {
    const resolved = readCurrentRoute();
    if (resolved.needsReplace) {
      syncBrowserUrl(resolved.canonicalUrl, "replace");
    }
  }, []);

  // Keep React routing state synchronized with browser Back/Forward and hash migrations.
  useEffect(() => {
    const syncFromWindowLocation = () => {
      const resolved = readCurrentRoute();
      if (resolved.needsReplace) {
        syncBrowserUrl(resolved.canonicalUrl, "replace");
      }
      setLocationState((prev) => ({
        route: resolved.route,
        chatSessionId: resolved.chatSessionId,
        search: resolved.search,
        requestedPath: resolved.requestedPath,
        source: "popstate",
        seq: prev.seq + 1,
      }));
    };

    window.addEventListener("popstate", syncFromWindowLocation);
    window.addEventListener("hashchange", syncFromWindowLocation);
    return () => {
      window.removeEventListener("popstate", syncFromWindowLocation);
      window.removeEventListener("hashchange", syncFromWindowLocation);
    };
  }, []);

  const buildPathForState = useCallback((state: AppLocationState): string => {
    if (state.route === "not_found") {
      return state.requestedPath ?? "/404";
    }
    return buildRoutePath(state.route, state.chatSessionId);
  }, []);

  const navigate = useCallback((nextRoute: NavRoute, options?: NavigateOptions) => {
    const nextChatSessionId = nextRoute === "chat" ? options?.chatSessionId ?? null : null;
    const mode = options?.replace ? "replace" : "push";
    const nextSearch = options?.search ?? "";
    const targetPath =
      nextRoute === "not_found"
        ? "/404"
        : buildRoutePath(nextRoute, nextChatSessionId);
    syncBrowserUrl(`${targetPath}${nextSearch}`, mode);
    setLocationState((prev) => ({
      route: nextRoute,
      chatSessionId: nextChatSessionId,
      search: nextSearch,
      requestedPath: null,
      source: mode === "replace" ? "replace" : "navigate",
      seq: prev.seq + 1,
    }));
  }, []);

  const updateQueryParams = useCallback(
    (patch: QueryPatch, options?: QueryUpdateOptions) => {
      const nextSearch = updateQueryString(locationState.search, patch);
      if (nextSearch === locationState.search) return;
      const targetPath = buildPathForState(locationState);
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      const mode = options?.replace === false ? "push" : "replace";
      syncBrowserUrl(`${targetPath}${nextSearch}${hash}`, mode);
      setLocationState((prev) => ({
        ...prev,
        search: nextSearch,
        source: mode === "replace" ? "replace" : "navigate",
        seq: prev.seq + 1,
      }));
    },
    [buildPathForState, locationState],
  );

  const openChatSession = useCallback(
    (sessionId: string | null, options?: { replace?: boolean }) => {
      navigate("chat", { chatSessionId: sessionId, replace: options?.replace });
    },
    [navigate],
  );

  const syncChatSessionInUrl = useCallback(
    (sessionId: string | null, options?: { replace?: boolean }) => {
      const mode = options?.replace ? "replace" : "push";
      const targetPath = buildRoutePath("chat", sessionId);
      syncBrowserUrl(targetPath, mode);
      setLocationState((prev) => {
        if (prev.route === "chat" && prev.chatSessionId === sessionId) {
          return prev;
        }
        return {
          route: "chat",
          chatSessionId: sessionId,
          search: "",
          requestedPath: null,
          source: mode === "replace" ? "replace" : "navigate",
          seq: prev.seq + 1,
        };
      });
    },
    [],
  );

  const canonicalPath = useMemo(
    () =>
      locationState.route === "not_found"
        ? locationState.requestedPath ?? "/404"
        : buildRoutePath(locationState.route, locationState.chatSessionId),
    [locationState.chatSessionId, locationState.requestedPath, locationState.route],
  );

  const searchParams = useMemo(
    () => new URLSearchParams(locationState.search.startsWith("?") ? locationState.search.slice(1) : locationState.search),
    [locationState.search],
  );
  const query = useMemo(() => parseQueryString(locationState.search), [locationState.search]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      route: locationState.route,
      chatSessionId: locationState.chatSessionId,
      search: locationState.search,
      requestedPath: locationState.requestedPath,
      canonicalPath,
      lastNavigationSource: locationState.source,
      navigationSeq: locationState.seq,
      searchParams,
      query,
      navigate,
      updateQueryParams,
      openChatSession,
      syncChatSessionInUrl,
    }),
    [
      canonicalPath,
      locationState.chatSessionId,
      locationState.requestedPath,
      locationState.route,
      locationState.search,
      locationState.seq,
      locationState.source,
      locationState.seq,
      navigate,
      openChatSession,
      query,
      searchParams,
      syncChatSessionInUrl,
      updateQueryParams,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
