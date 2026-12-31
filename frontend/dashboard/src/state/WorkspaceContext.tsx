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
  readCurrentRoute,
  syncBrowserUrl,
  type AppLocationState,
} from "../lib/appRoutes";
import type { NavRoute } from "../types";

export type NavigationSource = "initial" | "navigate" | "popstate" | "replace";

export interface NavigateOptions {
  chatSessionId?: string | null;
  replace?: boolean;
}

export interface WorkspaceContextValue extends AppLocationState {
  canonicalPath: string;
  lastNavigationSource: NavigationSource;
  /** Incrementing token emitted for every resolved location change (including popstate). */
  navigationSeq: number;
  navigate: (nextRoute: NavRoute, options?: NavigateOptions) => void;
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

  const navigate = useCallback((nextRoute: NavRoute, options?: NavigateOptions) => {
    const nextChatSessionId = nextRoute === "chat" ? options?.chatSessionId ?? null : null;
    const mode = options?.replace ? "replace" : "push";
    const targetPath = buildRoutePath(nextRoute, nextChatSessionId);
    syncBrowserUrl(targetPath, mode);
    setLocationState((prev) => ({
      route: nextRoute,
      chatSessionId: nextChatSessionId,
      source: mode === "replace" ? "replace" : "navigate",
      seq: prev.seq + 1,
    }));
  }, []);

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
          source: mode === "replace" ? "replace" : "navigate",
          seq: prev.seq + 1,
        };
      });
    },
    [],
  );

  const canonicalPath = useMemo(
    () => buildRoutePath(locationState.route, locationState.chatSessionId),
    [locationState.chatSessionId, locationState.route],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      route: locationState.route,
      chatSessionId: locationState.chatSessionId,
      canonicalPath,
      lastNavigationSource: locationState.source,
      navigationSeq: locationState.seq,
      navigate,
      openChatSession,
      syncChatSessionInUrl,
    }),
    [
      canonicalPath,
      locationState.chatSessionId,
      locationState.route,
      locationState.seq,
      locationState.source,
      navigate,
      openChatSession,
      syncChatSessionInUrl,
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
