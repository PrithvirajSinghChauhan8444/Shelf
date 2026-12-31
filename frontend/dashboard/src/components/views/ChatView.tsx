import {
  AlignLeft,
  ArrowUp,
  Check,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { starterPromptsForRoute } from "../../lib/agentReply";
import { fileName, formatShortDate } from "../../lib/format";
import { SPRING_SMOOTH } from "../../lib/motion";
import type {
  ChatSession,
  DataSourceMode,
  FileSummary,
  HomeBackdropScene,
  SearchMode,
} from "../../types";
import { AsciiShelfBackdrop } from "../chat/AsciiShelfBackdrop";
import { ChatMessageList } from "../chat/ChatMessageList";
import { OriginMorphDropUp, type OriginMorphDropUpOption } from "../ui/OriginMorphDropUp";
import { Tooltip } from "../ui/Tooltip";

const RETRIEVAL_MODE_OPTIONS: OriginMorphDropUpOption<SearchMode>[] = [
  {
    value: "hybrid",
    label: "Hybrid",
    description: "Keyword & semantic blend",
    icon: <Layers size={13} />,
  },
  {
    value: "text",
    label: "Text",
    description: "Exact names & file contents",
    icon: <AlignLeft size={13} />,
  },
  {
    value: "semantic",
    label: "Semantic",
    description: "Meaning & visual similarity",
    icon: <Sparkles size={13} />,
  },
];

interface ChatViewProps {
  sessions: ChatSession[];
  activeSession: ChatSession | null;
  defaultMode: SearchMode;
  backdropScene: HomeBackdropScene;
  sending: boolean;
  dataSource: DataSourceMode;
  focusedFile: FileSummary | null;
  onClearFocusedFile: () => void;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onRenameSession: (sessionId: string, title: string) => void;
  onTogglePinSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onSetSessionMode: (sessionId: string, mode: SearchMode) => void;
  onSetDefaultMode: (mode: SearchMode) => void;
  onSendMessage: (prompt: string) => void;
  onOpenFile: (fileId: number) => void;
  onOpenInSearch: (query: string) => void;
}

function sessionPreviewSnippet(session: ChatSession): string {
  const last = session.messages[session.messages.length - 1];
  if (!last) return "Empty session";
  return last.content.replace(/\s+/g, " ").trim();
}

export function ChatView({
  sessions,
  activeSession,
  defaultMode,
  backdropScene,
  sending,
  dataSource,
  focusedFile,
  onClearFocusedFile,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onTogglePinSession,
  onDeleteSession,
  onSetSessionMode,
  onSetDefaultMode,
  onSendMessage,
  onOpenFile,
  onOpenInSearch,
}: ChatViewProps) {
  const [filterText, setFilterText] = useState("");
  const [draft, setDraft] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [mobileSessionsOpen, setMobileSessionsOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const composerRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId) {
      window.setTimeout(() => renameInputRef.current?.select(), 20);
    }
  }, [renamingId]);

  const sortedAndFiltered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return [...sessions]
      .filter((session) => {
        if (!q) return true;
        if (session.title.toLowerCase().includes(q)) return true;
        return session.messages.some((msg) => msg.content.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [filterText, sessions]);

  const pinnedSessions = sortedAndFiltered.filter((s) => s.pinned);
  const recentSessions = sortedAndFiltered.filter((s) => !s.pinned);

  const starterPrompts = useMemo(() => starterPromptsForRoute("chat"), []);
  const isHeroEmpty = (activeSession?.messages.length ?? 0) === 0 && !sending;
  const useHeroGlass = isHeroEmpty && backdropScene !== "none";
  const activeMode = activeSession?.mode ?? defaultMode;

  const submit = (explicit?: string) => {
    const text = (explicit ?? draft).trim();
    if (!text || sending) return;
    onSendMessage(text);
    if (!explicit) {
      setDraft("");
      if (inputRef.current) inputRef.current.style.height = "auto";
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const startRename = (session: ChatSession) => {
    setRenamingId(session.id);
    setRenameDraft(session.title);
  };

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onRenameSession(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
  };

  const renderSessionRow = (session: ChatSession) => {
    const active = activeSession?.id === session.id;
    const isRenaming = renamingId === session.id;
    return (
      <div
        key={session.id}
        className={`session-row${active ? " session-row--active" : ""}`}
      >
        {isRenaming ? (
          <form
            className="session-rename-form"
            onSubmit={(event) => {
              event.preventDefault();
              commitRename();
            }}
          >
            <input
              ref={renameInputRef}
              type="text"
              className="input"
              value={renameDraft}
              onChange={(event) => setRenameDraft(event.target.value)}
              onBlur={commitRename}
              onKeyDown={(event) => {
                if (event.key === "Escape") setRenamingId(null);
              }}
              aria-label="Session title"
              style={{ height: 28, fontSize: "0.78rem", padding: "0 8px" }}
            />
            <button
              type="submit"
              className="btn btn--icon-sm btn--ghost"
              aria-label="Save title"
            >
              <Check size={13} />
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              className="session-row-main"
              onClick={() => {
                onSelectSession(session.id);
                setMobileSessionsOpen(false);
              }}
              onDoubleClick={() => startRename(session)}
            >
              <div className="session-row-top">
                <span className="session-row-title truncate">{session.title}</span>
                <span className="session-row-date tabular">
                  {formatShortDate(session.updated_at)}
                </span>
              </div>
              <div className="session-row-bottom">
                <span className="session-row-snippet truncate">
                  {sessionPreviewSnippet(session)}
                </span>
                <span className="count-chip session-row-count">{session.messages.length}</span>
              </div>
            </button>
            <div className="session-row-actions">
              <Tooltip content={session.pinned ? "Unpin session" : "Pin session"}>
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost"
                  aria-label={session.pinned ? "Unpin session" : "Pin session"}
                  onClick={() => onTogglePinSession(session.id)}
                >
                  <Pin size={12} style={session.pinned ? { color: "var(--focus-accent)" } : undefined} />
                </button>
              </Tooltip>
              <Tooltip content="Rename">
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost"
                  aria-label="Rename session"
                  onClick={() => startRename(session)}
                >
                  <Pencil size={12} />
                </button>
              </Tooltip>
              <Tooltip content="Delete session">
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost"
                  aria-label="Delete session"
                  onClick={() => onDeleteSession(session.id)}
                >
                  <Trash2 size={12} />
                </button>
              </Tooltip>
            </div>
          </>
        )}
      </div>
    );
  };

  const sessionsListContent = (
    <div className="sessions-pane-inner">
      <div className="sessions-pane-head">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 style={{ fontSize: "1rem" }}>Sessions</h2>
          <span className="count-chip">{sessions.length}</span>
        </div>
        <button
          type="button"
          className="btn btn--primary btn--sm pressable"
          onClick={() => {
            onCreateSession();
            setMobileSessionsOpen(false);
            window.setTimeout(() => inputRef.current?.focus(), 40);
          }}
        >
          <Plus size={13} aria-hidden="true" />
          New
        </button>
      </div>

      <div className="sessions-search-wrap">
        <Search size={13} style={{ color: "var(--ink-muted)", flexShrink: 0 }} aria-hidden="true" />
        <input
          type="search"
          value={filterText}
          onChange={(event) => setFilterText(event.target.value)}
          placeholder="Filter sessions…"
          aria-label="Filter chat sessions"
        />
        {filterText && (
          <button
            type="button"
            aria-label="Clear session filter"
            onClick={() => setFilterText("")}
            style={{ color: "var(--ink-muted)", display: "inline-flex" }}
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="sessions-list shelf-scroll">
        {sortedAndFiltered.length === 0 ? (
          <div className="sessions-empty">
            <MessageSquare size={18} style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
            <p className="muted" style={{ fontSize: "0.78rem" }}>
              {filterText ? "No sessions match your filter." : "No conversations yet."}
            </p>
          </div>
        ) : (
          <>
            {pinnedSessions.length > 0 && (
              <div className="sessions-group">
                <span className="label-sm sessions-group-label">Pinned</span>
                {pinnedSessions.map(renderSessionRow)}
              </div>
            )}
            {recentSessions.length > 0 && (
              <div className="sessions-group">
                <span className="label-sm sessions-group-label">Recent</span>
                {recentSessions.map(renderSessionRow)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="chat-page">
      <aside className="sessions-pane" aria-label="Chat sessions">
        {sessionsListContent}
      </aside>

      <section
        className={`chat-stage${isHeroEmpty ? " chat-stage--hero" : ""}${useHeroGlass ? " chat-stage--glass" : ""}`}
        aria-label="Agent conversation"
      >
        <AsciiShelfBackdrop visible={isHeroEmpty} scene={backdropScene} />

        <header className={`chat-stage-head${isHeroEmpty ? " chat-stage-head--hero" : ""}`}>
          <div className="chat-stage-title-group">
            <button
              type="button"
              className="btn btn--icon-sm btn--ghost mobile-only pressable"
              aria-label="Show sessions"
              onClick={() => setMobileSessionsOpen(true)}
            >
              <PanelLeft size={18} />
            </button>
            {isHeroEmpty ? (
              <div className="chat-stage-meta chat-stage-meta--hero">
                <span className="signal-pill signal-pill--safe" style={{ height: 22, fontSize: "0.7rem" }}>
                  <span className="signal-dot" aria-hidden="true" />
                  {dataSource === "live" ? "Live API · Local Index" : "Local-first · Preview"}
                </span>
              </div>
            ) : (
              <div style={{ minWidth: 0 }}>
                {activeSession ? (
                  <button
                    type="button"
                    className="chat-stage-title-btn"
                    onClick={() => startRename(activeSession)}
                  >
                    <h1 className="truncate">{activeSession.title}</h1>
                  </button>
                ) : (
                  <h1>Shelf</h1>
                )}
                <div className="chat-stage-meta">
                  <span className="signal-pill signal-pill--safe" style={{ height: 20, fontSize: "0.68rem" }}>
                    <span className="signal-dot" aria-hidden="true" />
                    {dataSource === "live" ? "Live API" : "Local Preview"}
                  </span>
                  {activeSession && (
                    <span className="muted tabular" style={{ fontSize: "0.72rem" }}>
                      {activeSession.messages.length} {activeSession.messages.length === 1 ? "message" : "messages"}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="chat-stage-actions">
            {activeSession && !isHeroEmpty && (
              <Tooltip content={activeSession.pinned ? "Unpin session" : "Pin session"}>
                <button
                  type="button"
                  className="btn btn--icon-sm pressable"
                  aria-label={activeSession.pinned ? "Unpin session" : "Pin session"}
                  onClick={() => onTogglePinSession(activeSession.id)}
                >
                  <Pin size={16} style={activeSession.pinned ? { color: "var(--focus-accent)" } : undefined} />
                </button>
              </Tooltip>
            )}
          </div>
        </header>

        <div className="chat-stage-scroll shelf-scroll">
          <div className="chat-stage-prose-wrap">
            <ChatMessageList
              messages={activeSession?.messages ?? []}
              sending={sending}
              starterPrompts={starterPrompts}
              emptyTitle="Ask your archive, privately."
              emptySubtitle="Find any photo, document, voice note, or video. Linked and indexed on your machine, never uploaded."
              onSelectPrompt={(prompt) => submit(prompt)}
              onOpenFile={onOpenFile}
              onOpenInSearch={onOpenInSearch}
            />
          </div>
        </div>

        <div className="chat-stage-composer-wrap">
          <form ref={composerRef} className="chat-stage-composer" onSubmit={handleSubmit}>
            {focusedFile && (
              <div className="chat-composer-context">
                <span className="agent-context-pill agent-context-pill--file">
                  <span className="truncate">Focused: {fileName(focusedFile.path)}</span>
                  <button
                    type="button"
                    aria-label="Clear focused file"
                    onClick={onClearFocusedFile}
                  >
                    <X size={11} />
                  </button>
                </span>
              </div>
            )}

            {voiceActive && (
              <div className="insight-strip" style={{ padding: "8px 10px" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.78rem" }}>
                  <span className="signal-dot alive-dot" style={{ color: "var(--risk)" }} />
                  Voice capture ready — connects to Python <code className="mono">/v1/voice/transcribe</code>.
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost pressable"
                  onClick={() => {
                    setDraft("Summarize my recent documents");
                    setVoiceActive(false);
                  }}
                >
                  Insert sample
                </button>
              </div>
            )}

            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                event.target.style.height = "auto";
                event.target.style.height = `${Math.min(event.target.scrollHeight, 168)}px`;
              }}
              onKeyDown={handleComposerKey}
              placeholder="Ask Shelf about your files, summarize a document, or start a follow-up…"
              aria-label="Message Shelf agent"
            />

            <div className="chat-stage-composer-foot">
              <div className="chat-stage-composer-foot-left">
                <OriginMorphDropUp
                  ariaLabel="Retrieval mode"
                  value={activeMode}
                  options={RETRIEVAL_MODE_OPTIONS}
                  clearAboveRef={composerRef}
                  onChange={(mode) => {
                    if (activeSession) {
                      onSetSessionMode(activeSession.id, mode);
                    } else {
                      onSetDefaultMode(mode);
                    }
                  }}
                />
                <span className="muted chat-stage-composer-hint">
                  Enter to send · Shift+Enter for new line
                </span>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Tooltip content={voiceActive ? "Stop voice input" : "Voice prompt (STT)"}>
                  <button
                    type="button"
                    className={`btn btn--icon-sm pressable${voiceActive ? " btn--danger" : " btn--ghost"}`}
                    aria-label="Voice prompt"
                    aria-pressed={voiceActive}
                    onClick={() => setVoiceActive((prev) => !prev)}
                  >
                    {voiceActive ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
                </Tooltip>
                <button
                  type="submit"
                  className="btn btn--primary btn--sm pressable"
                  disabled={!draft.trim() || sending}
                  style={{ height: 34, padding: "0 14px", fontSize: "0.84rem" }}
                >
                  Send
                  <ArrowUp size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Mobile Sessions Drawer */}
      <AnimatePresence>
        {mobileSessionsOpen && (
          <>
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSessionsOpen(false)}
            />
            <motion.aside
              className="mobile-drawer mobile-drawer--left"
              initial={{ x: -300, opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0.6 }}
              transition={SPRING_SMOOTH}
              aria-label="Chat sessions drawer"
            >
              {sessionsListContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
