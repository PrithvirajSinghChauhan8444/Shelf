import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Film,
  Headphones,
  Image as ImageIcon,
  Layers,
  Mic,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fileName, formatShortDate } from "../../lib/format";
import type { ChatMessage } from "../../types";
import { BrandMark } from "../ui/BrandMark";
import { KindBadge } from "../ui/KindBadge";
import { Tooltip } from "../ui/Tooltip";

interface ChatMessageListProps {
  messages: ChatMessage[];
  sending: boolean;
  compact?: boolean;
  starterPrompts?: string[];
  emptyTitle?: string;
  emptySubtitle?: string;
  onSelectPrompt?: (prompt: string) => void;
  onOpenFile: (fileId: number) => void;
  onOpenInSearch?: (prompt: string) => void;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function MessageBody({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/).filter(Boolean);
  return (
    <div className="chat-prose">
      {blocks.map((block, index) => {
        const lines = block.split("\n").filter(Boolean);
        const allBullets = lines.length > 0 && lines.every((line) => line.startsWith("• "));
        if (allBullets) {
          return (
            <ul key={index} className="chat-bullet-list">
              {lines.map((line, lineIdx) => (
                <li key={lineIdx}>{line.slice(2)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} style={{ whiteSpace: "pre-line" }}>
            {block}
          </p>
        );
      })}
    </div>
  );
}

const HERO_MEDIA_KINDS = [
  {
    id: "photos",
    label: "Photos",
    icon: ImageIcon,
    bg: "var(--kind-photo)",
    prompt: "Find sunset coast photos",
  },
  {
    id: "docs",
    label: "Documents",
    icon: FileText,
    bg: "var(--kind-document)",
    prompt: "Summarize my recent documents",
  },
  {
    id: "audio",
    label: "Audio",
    icon: Headphones,
    bg: "var(--kind-audio)",
    prompt: "What did the design review voice note cover?",
  },
  {
    id: "video",
    label: "Video",
    icon: Film,
    bg: "var(--kind-video)",
    prompt: "Show my latest video clips and related files",
  },
] as const;

function starterMetaForPrompt(prompt: string): { icon: typeof FileText; label: string; color: string } {
  const lower = prompt.toLowerCase();
  if (lower.includes("photo") || lower.includes("image") || lower.includes("sunset") || lower.includes("coast")) {
    return { icon: ImageIcon, label: "Photos", color: "var(--kind-photo)" };
  }
  if (lower.includes("voice") || lower.includes("audio") || lower.includes("note") || lower.includes("podcast")) {
    return { icon: Mic, label: "Audio", color: "var(--kind-audio)" };
  }
  if (lower.includes("duplicate") || lower.includes("largest") || lower.includes("clean") || lower.includes("version")) {
    return { icon: Layers, label: "Curation", color: "var(--focus-accent)" };
  }
  if (lower.includes("video") || lower.includes("clip")) {
    return { icon: Film, label: "Video", color: "var(--kind-video)" };
  }
  return { icon: FileText, label: "Documents", color: "var(--kind-document)" };
}

export function ChatMessageList({
  messages,
  sending,
  compact = false,
  starterPrompts = [],
  emptyTitle = "Ask your archive, privately.",
  emptySubtitle = "Find any photo, document, voice note, or video. Linked and indexed on your machine, never uploaded.",
  onSelectPrompt,
  onOpenFile,
  onOpenInSearch,
}: ChatMessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  const handleCopy = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === message.id ? null : current));
      }, 1600);
    } catch {
      // Clipboard API may be blocked in insecure contexts.
    }
  };

  if (messages.length === 0 && !sending) {
    if (compact) {
      return (
        <div className="chat-empty chat-empty--compact">
          <BrandMark size={34} />
          <div className="chat-empty-copy">
            <h3>{emptyTitle}</h3>
            <p className="muted">{emptySubtitle}</p>
          </div>
          {starterPrompts.length > 0 && onSelectPrompt && (
            <div className="chat-starter-grid chat-starter-grid--compact">
              {starterPrompts.map((prompt) => {
                const meta = starterMetaForPrompt(prompt);
                const Icon = meta.icon;
                return (
                  <button
                    key={prompt}
                    type="button"
                    className="chat-starter-btn pressable-tile"
                    onClick={() => onSelectPrompt(prompt)}
                  >
                    <Icon size={16} aria-hidden="true" style={{ color: meta.color, flexShrink: 0 }} />
                    <span>{prompt}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="chat-empty chat-empty--hero">
        <div className="chat-hero-brand-row">
          <div className="chat-hero-mark">
            <BrandMark size={54} />
          </div>
          <div className="chat-hero-kinds" role="group" aria-label="Indexed media types">
            {HERO_MEDIA_KINDS.map((kind) => {
              const Icon = kind.icon;
              return (
                <Tooltip key={kind.id} content={`Ask about ${kind.label}`}>
                  <button
                    type="button"
                    className="chat-hero-kind-tile pressable"
                    style={{ background: kind.bg }}
                    aria-label={`Ask about ${kind.label}`}
                    onClick={() => onSelectPrompt?.(kind.prompt)}
                  >
                    <Icon size={20} strokeWidth={2} aria-hidden="true" />
                  </button>
                </Tooltip>
              );
            })}
          </div>
        </div>

        <div className="chat-empty-copy chat-empty-copy--hero">
          <h1>{emptyTitle}</h1>
          <p className="muted">{emptySubtitle}</p>
        </div>

        {starterPrompts.length > 0 && onSelectPrompt && (
          <div className="chat-starter-grid chat-starter-grid--hero">
            {starterPrompts.map((prompt) => {
              const meta = starterMetaForPrompt(prompt);
              const Icon = meta.icon;
              return (
                <button
                  key={prompt}
                  type="button"
                  className="chat-starter-btn chat-starter-btn--hero pressable-tile"
                  onClick={() => onSelectPrompt(prompt)}
                >
                  <span
                    className="chat-starter-icon-tile"
                    style={{ background: meta.color }}
                    aria-hidden="true"
                  >
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <span className="chat-starter-text">
                    <span className="chat-starter-label">{meta.label}</span>
                    <span className="chat-starter-prompt">{prompt}</span>
                  </span>
                  <ArrowUpRight size={15} className="chat-starter-arrow" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`chat-stream${compact ? " chat-stream--compact" : ""}`}>
      {messages.map((message) => {
        const isUser = message.role === "user";
        return (
          <article
            key={message.id}
            className={`chat-msg ${isUser ? "chat-msg--user" : "chat-msg--assistant"}${message.status === "error" ? " chat-msg--error" : ""}`}
          >
            {isUser ? (
              <div className="chat-user-bubble">
                <p style={{ whiteSpace: "pre-wrap" }}>{message.content}</p>
                <div className="chat-msg-meta">
                  {message.context_label && (
                    <span className="chat-context-tag">{message.context_label}</span>
                  )}
                  <span className="tabular">{formatMessageTime(message.created_at)}</span>
                </div>
              </div>
            ) : (
              <div className="chat-assistant-block">
                <div className="chat-assistant-head">
                  <span className="chat-assistant-badge">
                    <Sparkles size={12} aria-hidden="true" />
                    Shelf
                  </span>
                  {message.mode && <span className="ext-chip">{message.mode}</span>}
                  <span className="muted tabular" style={{ fontSize: "0.7rem" }}>
                    {formatMessageTime(message.created_at) || formatShortDate(message.created_at)}
                  </span>
                </div>

                <MessageBody content={message.content} />

                {message.citations && message.citations.length > 0 && (
                  <div className="chat-citations">
                    {message.citations.map((citation) => (
                      <button
                        key={`${message.id}-${citation.file_id}`}
                        type="button"
                        className="filter-pill pressable chat-citation-pill"
                        onClick={() => onOpenFile(citation.file_id)}
                      >
                        <KindBadge kind={citation.file_type} size="sm" />
                        <span className="truncate">{fileName(citation.path)}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="chat-assistant-actions">
                  <Tooltip content={copiedId === message.id ? "Copied" : "Copy answer"}>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm pressable"
                      onClick={() => void handleCopy(message)}
                    >
                      {copiedId === message.id ? <Check size={12} /> : <Copy size={12} />}
                      {copiedId === message.id ? "Copied" : "Copy"}
                    </button>
                  </Tooltip>
                  {onOpenInSearch && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm pressable"
                      onClick={() => {
                        const prevIndex = messages.findIndex((m) => m.id === message.id) - 1;
                        const queryText = prevIndex >= 0 ? messages[prevIndex].content : message.content;
                        onOpenInSearch(queryText.slice(0, 80));
                      }}
                    >
                      <Search size={12} />
                      Open in Search
                    </button>
                  )}
                </div>
              </div>
            )}
          </article>
        );
      })}

      {sending && (
        <div className="chat-msg chat-msg--assistant" aria-live="polite">
          <div className="chat-assistant-block">
            <div className="chat-assistant-head">
              <span className="chat-assistant-badge">
                <Sparkles size={12} aria-hidden="true" />
                Shelf
              </span>
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Searching your library…
              </span>
            </div>
            <div className="chat-thinking" aria-hidden="true">
              <span className="chat-thinking-dot" />
              <span className="chat-thinking-dot" />
              <span className="chat-thinking-dot" />
            </div>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
