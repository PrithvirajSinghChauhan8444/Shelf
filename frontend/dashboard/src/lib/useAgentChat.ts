import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { searchFiles } from "./api";
import {
  buildPreviewAgentReply,
  buildSeedSessions,
  createMessageId,
  createSessionId,
  deriveSessionTitle,
  routeContextLabel,
} from "./agentReply";
import { fileName } from "./format";
import type {
  ChatCitation,
  ChatMessage,
  ChatSession,
  DataSourceMode,
  FileDetails,
  FileSummary,
  NavRoute,
  SearchMode,
} from "../types";

const STORAGE_KEY = "shelf_chat_sessions_v1";

function loadInitialSessions(): ChatSession[] {
  if (typeof window === "undefined") return buildSeedSessions();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildSeedSessions();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return buildSeedSessions();
    return parsed as ChatSession[];
  } catch {
    return buildSeedSessions();
  }
}

export interface UseAgentChatOptions {
  dataSource: DataSourceMode;
  files: FileSummary[];
  detailsMap: Record<number, FileDetails>;
  defaultMode: SearchMode;
  initialSessionId?: string | null;
  onSessionCreated?: (sessionId: string, routeContext?: NavRoute) => void;
  onNotify?: (message: string) => void;
}

export interface SendMessageOptions {
  sessionId?: string;
  routeContext?: NavRoute;
  focusedFileId?: number | null;
  mode?: SearchMode;
}

export function useAgentChat({
  dataSource,
  files,
  detailsMap,
  defaultMode,
  initialSessionId = null,
  onSessionCreated,
  onNotify,
}: UseAgentChatOptions) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadInitialSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    if (!initialSessionId) return null;
    return initialSessionId;
  });
  const [dockOpen, setDockOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [focusedFileId, setFocusedFileId] = useState<number | null>(null);
  const deletedSnapshotRef = useRef<{ session: ChatSession; index: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore quota or storage errors in restricted browsing contexts.
    }
  }, [sessions]);

  const activeSession = useMemo(
    () => (activeSessionId ? sessions.find((item) => item.id === activeSessionId) ?? null : null),
    [activeSessionId, sessions],
  );

  const totalMessages = useMemo(
    () => sessions.reduce((sum, session) => sum + session.messages.length, 0),
    [sessions],
  );

  const createSession = useCallback(
    (options?: { title?: string; routeContext?: NavRoute; mode?: SearchMode; activate?: boolean }): ChatSession => {
      const now = new Date().toISOString();
      const session: ChatSession = {
        id: createSessionId(),
        title: options?.title?.trim() || "New session",
        created_at: now,
        updated_at: now,
        pinned: false,
        route_context: options?.routeContext,
        mode: options?.mode ?? defaultMode,
        messages: [],
      };
      setSessions((prev) => [session, ...prev]);
      if (options?.activate !== false) {
        setActiveSessionId(session.id);
      }
      return session;
    },
    [defaultMode],
  );

  const selectSession = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const openHome = useCallback(() => {
    setFocusedFileId(null);
    setActiveSessionId(null);
  }, []);

  const renameSession = useCallback((sessionId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId
          ? { ...session, title: trimmed, updated_at: new Date().toISOString() }
          : session,
      ),
    );
  }, []);

  const togglePinSession = useCallback((sessionId: string) => {
    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId ? { ...session, pinned: !session.pinned } : session,
      ),
    );
  }, []);

  const setSessionMode = useCallback((sessionId: string, mode: SearchMode) => {
    setSessions((prev) =>
      prev.map((session) => (session.id === sessionId ? { ...session, mode } : session)),
    );
  }, []);

  const deleteSession = useCallback(
    (sessionId: string): { removedWasActive: boolean; nextActiveSessionId: string | null } => {
      const index = sessions.findIndex((item) => item.id === sessionId);
      if (index === -1) {
        return { removedWasActive: false, nextActiveSessionId: activeSessionId };
      }
      const remaining = sessions.filter((item) => item.id !== sessionId);
      const removedWasActive = activeSessionId === sessionId;
      const nextActiveSessionId = removedWasActive ? remaining[0]?.id ?? null : activeSessionId;
      deletedSnapshotRef.current = { session: sessions[index], index };
      setSessions(remaining);
      if (removedWasActive) {
        setActiveSessionId(nextActiveSessionId);
      }
      onNotify?.("Session removed");
      return { removedWasActive, nextActiveSessionId };
    },
    [activeSessionId, onNotify, sessions],
  );

  const undoDeleteSession = useCallback((): string | null => {
    const snapshot = deletedSnapshotRef.current;
    if (!snapshot) return null;
    deletedSnapshotRef.current = null;
    setSessions((prev) => {
      const next = [...prev];
      const targetIndex = Math.min(Math.max(0, snapshot.index), next.length);
      next.splice(targetIndex, 0, snapshot.session);
      return next;
    });
    setActiveSessionId(snapshot.session.id);
    return snapshot.session.id;
  }, []);

  const appendMessage = useCallback((sessionId: string, message: ChatMessage, newTitle?: string) => {
    setSessions((prev) => {
      const exists = prev.some((item) => item.id === sessionId);
      if (!exists) return prev;
      return prev.map((session) => {
        if (session.id !== sessionId) return session;
        return {
          ...session,
          title: newTitle ?? session.title,
          updated_at: message.created_at,
          messages: [...session.messages, message],
        };
      });
    });
  }, []);

  const sendMessage = useCallback(
    async (rawPrompt: string, options?: SendMessageOptions) => {
      const prompt = rawPrompt.trim();
      if (!prompt || sending) return;

      let targetSessionId = options?.sessionId ?? activeSession?.id ?? null;
      let isFirstMessage = false;
      const mode = options?.mode ?? activeSession?.mode ?? defaultMode;
      const routeCtx = options?.routeContext;
      const effectiveFileId = options?.focusedFileId ?? focusedFileId;

      if (!targetSessionId) {
        const created = createSession({
          title: deriveSessionTitle(prompt),
          routeContext: routeCtx,
          mode,
          activate: true,
        });
        targetSessionId = created.id;
        isFirstMessage = true;
        onSessionCreated?.(created.id, routeCtx);
      } else {
        const existing = sessions.find((item) => item.id === targetSessionId);
        isFirstMessage = !existing || existing.messages.length === 0;
      }

      const contextParts: string[] = [];
      if (routeCtx) contextParts.push(routeContextLabel(routeCtx));
      if (effectiveFileId !== null) {
        const target = files.find((item) => item.id === effectiveFileId);
        if (target) contextParts.push(fileName(target.path));
      }

      const userMessage: ChatMessage = {
        id: createMessageId("u"),
        role: "user",
        content: prompt,
        created_at: new Date().toISOString(),
        mode,
        context_label: contextParts.length > 0 ? contextParts.join(" · ") : undefined,
      };

      const nextTitle = isFirstMessage ? deriveSessionTitle(prompt) : undefined;
      appendMessage(targetSessionId, userMessage, nextTitle);
      setSending(true);

      try {
        if (dataSource === "live") {
          const response = await searchFiles(prompt, 8, mode);
          const citations: ChatCitation[] = response.results.slice(0, 5).map((hit) => ({
            file_id: hit.file_id,
            path: hit.path,
            file_type: hit.file_type,
            snippet: hit.snippet,
          }));

          const content =
            response.answer?.trim() ||
            (response.results.length > 0
              ? `Found ${response.results.length} matching ${response.results.length === 1 ? "item" : "items"} via the live orchestration API:\n\n${response.results
                  .slice(0, 4)
                  .map((hit) => `• ${fileName(hit.path)} — ${hit.snippet || hit.path}`)
                  .join("\n")}`
              : `No indexed results were returned by the live API for “${prompt}”. The orchestration backend is currently running in scaffold mode — switch to Preview in the rail menu to try grounded answers over sample files.`);

          appendMessage(targetSessionId, {
            id: createMessageId("a"),
            role: "assistant",
            content,
            created_at: new Date().toISOString(),
            mode,
            citations,
            status: "ready",
          });
        } else {
          // Brief natural pause so the response indicator is perceptible without feeling sluggish.
          await new Promise((resolve) => window.setTimeout(resolve, 180));
          const reply = buildPreviewAgentReply({
            prompt,
            mode,
            routeContext: routeCtx,
            focusedFileId: effectiveFileId,
            files,
            detailsMap,
          });
          appendMessage(targetSessionId, {
            id: createMessageId("a"),
            role: "assistant",
            content: reply.content,
            created_at: new Date().toISOString(),
            mode,
            citations: reply.citations,
            status: "ready",
          });
        }
      } catch (reason: unknown) {
        const message = reason instanceof Error ? reason.message : "Unable to reach the Shelf API";
        appendMessage(targetSessionId, {
          id: createMessageId("a"),
          role: "assistant",
          content: `Request failed: ${message}. Check that the orchestration server is running or switch to Preview mode.`,
          created_at: new Date().toISOString(),
          mode,
          status: "error",
        });
        onNotify?.(message);
      } finally {
        setSending(false);
      }
    },
    [
      activeSession,
      appendMessage,
      createSession,
      dataSource,
      defaultMode,
      detailsMap,
      files,
      focusedFileId,
      onNotify,
      onSessionCreated,
      sending,
      sessions,
    ],
  );

  return {
    sessions,
    activeSession,
    activeSessionId: activeSession?.id ?? null,
    totalMessages,
    dockOpen,
    setDockOpen,
    sending,
    focusedFileId,
    setFocusedFileId,
    createSession,
    selectSession,
    openHome,
    renameSession,
    togglePinSession,
    setSessionMode,
    deleteSession,
    undoDeleteSession,
    sendMessage,
  };
}
