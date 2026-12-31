import {
  ArrowUp,
  ChevronDown,
  Maximize2,
  MessageSquare,
  Plus,
  Sparkles,
  SquarePen,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { routeContextLabel, starterPromptsForRoute } from "../../lib/agentReply";
import { fileName } from "../../lib/format";
import { glassPanelVariants, SPRING_SNAPPY } from "../../lib/motion";
import type {
  ChatSession,
  DataSourceMode,
  FileSummary,
  NavRoute,
  SearchMode,
} from "../../types";
import { ChatMessageList } from "../chat/ChatMessageList";
import { Tooltip } from "../ui/Tooltip";

interface AgentDockProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  route: NavRoute;
  dataSource: DataSourceMode;
  sessions: ChatSession[];
  activeSession: ChatSession | null;
  sending: boolean;
  focusedFile: FileSummary | null;
  onClearFocusedFile: () => void;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onSendMessage: (prompt: string) => void;
  onOpenFullChat: () => void;
  onOpenFile: (fileId: number) => void;
  onOpenInSearch: (query: string) => void;
  onSetMode: (mode: SearchMode) => void;
}

const MODES: SearchMode[] = ["hybrid", "text", "semantic"];

export function AgentDock({
  open,
  onOpenChange,
  route,
  dataSource,
  sessions,
  activeSession,
  sending,
  focusedFile,
  onClearFocusedFile,
  onSelectSession,
  onNewSession,
  onSendMessage,
  onOpenFullChat,
  onOpenFile,
  onOpenInSearch,
  onSetMode,
}: AgentDockProps) {
  const [draft, setDraft] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setPickerOpen(false);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, activeSession?.id]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [pickerOpen]);

  const starterPrompts = useMemo(() => starterPromptsForRoute(route), [route]);
  const activeMode = activeSession?.mode ?? "hybrid";

  const cycleMode = () => {
    const next = MODES[(MODES.indexOf(activeMode) + 1) % MODES.length];
    onSetMode(next);
  };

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

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      onOpenChange(false);
    }
  };

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => {
          if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
          return b.updated_at.localeCompare(a.updated_at);
        })
        .slice(0, 6),
    [sessions],
  );

  return (
    <div className="agent-dock-root">
      <AnimatePresence mode="wait" initial={false}>
        {open ? (
          <motion.section
            key="agent-dock-panel"
            role="dialog"
            aria-label="Ask Shelf agent"
            className="agent-dock-panel popover-surface"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
            style={{ transformOrigin: "bottom right" }}
          >
            <header className="agent-dock-head">
              <div className="agent-dock-session-wrap" ref={pickerRef}>
                <button
                  type="button"
                  className="agent-dock-session-btn pressable"
                  aria-expanded={pickerOpen}
                  onClick={() => setPickerOpen((prev) => !prev)}
                >
                  <Sparkles size={13} style={{ color: "var(--focus-accent)", flexShrink: 0 }} aria-hidden="true" />
                  <span className="truncate">
                    {activeSession?.title ?? "Ask Shelf"}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`muted dropdown-chevron${pickerOpen ? " dropdown-chevron--open" : ""}`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {pickerOpen && (
                    <motion.div
                      className="agent-dock-picker"
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      variants={glassPanelVariants}
                      style={{ transformOrigin: "top left" }}
                    >
                      <button
                        type="button"
                        className="popover-option"
                        onClick={() => {
                          onNewSession();
                          setPickerOpen(false);
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 500 }}>
                          <Plus size={13} />
                          New session
                        </span>
                      </button>
                      <div className="agent-dock-picker-divider" />
                      {recentSessions.map((session) => (
                        <button
                          key={session.id}
                          type="button"
                          className={`popover-option${session.id === activeSession?.id ? " popover-option--selected" : ""}`}
                          onClick={() => {
                            onSelectSession(session.id);
                            setPickerOpen(false);
                          }}
                        >
                          <span className="truncate" style={{ minWidth: 0 }}>{session.title}</span>
                          <span className="count-chip">{session.messages.length}</span>
                        </button>
                      ))}
                      <div className="agent-dock-picker-divider" />
                      <button
                        type="button"
                        className="popover-option"
                        onClick={() => {
                          setPickerOpen(false);
                          onOpenFullChat();
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                          <MessageSquare size={13} />
                          All sessions ({sessions.length})
                        </span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="agent-dock-actions">
                <Tooltip content="New chat session">
                  <button
                    type="button"
                    className="btn btn--icon-sm btn--ghost pressable"
                    aria-label="Start new chat session"
                    onClick={onNewSession}
                  >
                    <SquarePen size={14} />
                  </button>
                </Tooltip>
                <Tooltip content="Open Chat & Sessions">
                  <button
                    type="button"
                    className="btn btn--icon-sm btn--ghost pressable"
                    aria-label="Expand to Chat and Sessions page"
                    onClick={onOpenFullChat}
                  >
                    <Maximize2 size={14} />
                  </button>
                </Tooltip>
                <Tooltip content="Minimize (Esc)">
                  <button
                    type="button"
                    className="btn btn--icon-sm btn--ghost pressable"
                    aria-label="Minimize agent dock"
                    onClick={() => onOpenChange(false)}
                  >
                    <X size={14} />
                  </button>
                </Tooltip>
              </div>
            </header>

            <div className="agent-dock-context-bar">
              <span className="agent-context-pill">
                Context: {routeContextLabel(route)}
              </span>
              {focusedFile && (
                <span className="agent-context-pill agent-context-pill--file">
                  <span className="truncate">{fileName(focusedFile.path)}</span>
                  <button
                    type="button"
                    aria-label="Clear focused file"
                    onClick={onClearFocusedFile}
                  >
                    <X size={11} />
                  </button>
                </span>
              )}
              <span className="agent-context-mode">
                {dataSource === "live" ? "Live API" : "Preview"}
              </span>
            </div>

            <div className="agent-dock-body shelf-scroll">
              <ChatMessageList
                messages={activeSession?.messages ?? []}
                sending={sending}
                compact
                starterPrompts={starterPrompts}
                emptyTitle={`Ask about ${routeContextLabel(route)}`}
                emptySubtitle="Keep browsing while talking to Shelf. Conversations sync automatically with Chat & Sessions."
                onSelectPrompt={(prompt) => submit(prompt)}
                onOpenFile={onOpenFile}
                onOpenInSearch={onOpenInSearch}
              />
            </div>

            <form className="agent-dock-composer" onSubmit={handleSubmit}>
              <textarea
                ref={inputRef}
                rows={1}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  event.target.style.height = "auto";
                  event.target.style.height = `${Math.min(event.target.scrollHeight, 108)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder={`Ask Shelf about ${routeContextLabel(route).toLowerCase()} or any file…`}
                aria-label="Message Shelf agent"
              />
              <div className="agent-dock-composer-foot">
                <button
                  type="button"
                  className="ext-chip agent-mode-toggle pressable"
                  onClick={cycleMode}
                  aria-label={`Retrieval mode ${activeMode}, click to switch`}
                >
                  {activeMode}
                </button>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span className="muted" style={{ fontSize: "0.68rem" }}>
                    ⌘J
                  </span>
                  <button
                    type="submit"
                    className="btn btn--primary btn--icon-sm pressable"
                    aria-label="Send message"
                    disabled={!draft.trim() || sending}
                    style={{ borderRadius: "50%" }}
                  >
                    <ArrowUp size={14} />
                  </button>
                </div>
              </div>
            </form>
          </motion.section>
        ) : (
          <motion.button
            key="agent-dock-fab"
            type="button"
            className="agent-dock-fab pressable"
            aria-label="Ask Shelf agent (Command+J)"
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 6 }}
            transition={SPRING_SNAPPY}
            onClick={() => onOpenChange(true)}
          >
            <span className="agent-dock-fab-icon" aria-hidden="true">
              <Sparkles size={14} />
            </span>
            <span className="agent-dock-fab-label">Ask Shelf</span>
            <span className="kbd agent-dock-fab-kbd">⌘J</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
