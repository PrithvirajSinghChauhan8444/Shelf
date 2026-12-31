import { MessageSquare, Pin, Plus, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { formatShortDate } from "../../lib/format";
import type { ChatSession } from "../../types";

interface SessionsSubmenuProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  pinned?: boolean;
  onTogglePinned?: () => void;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onTogglePinSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
}

function previewSnippet(session: ChatSession): string {
  const last = session.messages[session.messages.length - 1];
  if (!last) return "Empty chat — ready for a prompt";
  return last.content.replace(/\s+/g, " ").trim();
}

export function SessionsSubmenu({
  sessions,
  activeSessionId,
  pinned = false,
  onTogglePinned,
  onSelectSession,
  onCreateSession,
  onTogglePinSession,
  onDeleteSession,
}: SessionsSubmenuProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...sessions]
      .filter((session) => {
        if (!needle) return true;
        if (session.title.toLowerCase().includes(needle)) return true;
        return session.messages.some((msg) => msg.content.toLowerCase().includes(needle));
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [query, sessions]);

  const pinnedSessions = filtered.filter((s) => s.pinned);
  const recentSessions = filtered.filter((s) => !s.pinned);

  const renderRow = (session: ChatSession) => {
    const active = session.id === activeSessionId;
    return (
      <div
        key={session.id}
        className={`session-row session-sub-row${active ? " session-row--active" : ""}`}
      >
        <button
          type="button"
          className="session-row-main"
          onClick={() => onSelectSession(session.id)}
        >
          <div className="session-row-top">
            <span className="session-row-title truncate">{session.title}</span>
            <span className="session-row-date tabular">
              {formatShortDate(session.updated_at)}
            </span>
          </div>
          <div className="session-row-bottom">
            <span className="session-row-snippet truncate">{previewSnippet(session)}</span>
            <span className="count-chip session-row-count">{session.messages.length}</span>
          </div>
        </button>

        <div className="session-row-actions">
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost"
            aria-label={session.pinned ? `Unpin ${session.title}` : `Pin ${session.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onTogglePinSession(session.id);
            }}
          >
            <Pin size={12} style={session.pinned ? { color: "var(--focus-accent)" } : undefined} />
          </button>
          <button
            type="button"
            className="btn btn--icon-sm btn--ghost"
            aria-label={`Delete ${session.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onDeleteSession(session.id);
            }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="sessions-submenu-inner">
      <div className="folders-pane-head">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: "0.9375rem", letterSpacing: "-0.01em" }}>
            Sessions
          </span>
          <span className="count-chip">{sessions.length}</span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {onTogglePinned && (
            <button
              type="button"
              className={`sessions-pin-btn pressable${pinned ? " sessions-pin-btn--active" : ""}`}
              aria-pressed={pinned}
              aria-label={pinned ? "Unpin sessions panel" : "Pin sessions panel"}
              onClick={onTogglePinned}
            >
              <Pin size={13} fill={pinned ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary btn--sm pressable"
            onClick={onCreateSession}
          >
            <Plus size={13} aria-hidden="true" />
            New
          </button>
        </div>
      </div>

      <div style={{ padding: "0 12px 10px" }}>
        <label className="tree-search-wrap">
          <Search size={13} className="muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter sessions…"
            aria-label="Filter chat sessions"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear session filter"
              onClick={() => setQuery("")}
              style={{ color: "var(--ink-muted)", display: "inline-flex" }}
            >
              <X size={12} />
            </button>
          )}
        </label>
      </div>

      <div className="sessions-submenu-list shelf-scroll">
        {filtered.length === 0 ? (
          <div className="sessions-empty" style={{ padding: "24px 12px" }}>
            <MessageSquare size={16} style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
            <p className="muted" style={{ fontSize: "0.75rem" }}>
              {query ? "No sessions match." : "No chats yet."}
            </p>
          </div>
        ) : (
          <>
            {pinnedSessions.length > 0 && (
              <div className="sessions-group">
                <span className="label-sm sessions-group-label">Pinned</span>
                {pinnedSessions.map(renderRow)}
              </div>
            )}
            {recentSessions.length > 0 && (
              <div className="sessions-group">
                <span className="label-sm sessions-group-label">Recent</span>
                {recentSessions.map(renderRow)}
              </div>
            )}
          </>
        )}
      </div>

      <div className="folders-popover-foot">
        <span className="muted" style={{ fontSize: "0.6875rem" }}>
          {pinned ? "Pinned · unpin to auto-hide" : "Click icon for new chat"}
        </span>
        {!pinned && (
          <span className="muted" style={{ fontSize: "0.6875rem" }}>
            <kbd className="kbd">Esc</kbd> to close
          </span>
        )}
      </div>
    </div>
  );
}
