import {
  CalendarDays,
  Keyboard,
  Layers,
  LayoutGrid,
  MessageSquare,
  Network,
  Search,
  Settings,
  Sparkles,
  SunMoon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { fileName } from "../../lib/format";
import { glassPanelVariants } from "../../lib/motion";
import { useOverlayLayer } from "../../lib/useOverlayLayer";
import type { FileSummary, NavRoute } from "../../types";
import { KindBadge } from "../ui/KindBadge";

interface CommandPaletteProps {
  open: boolean;
  files: FileSummary[];
  onClose: () => void;
  onNavigate: (route: NavRoute) => void;
  onSelectFile: (fileId: number) => void;
  onToggleTheme: () => void;
  onSearchQuery: (query: string) => void;
  onOpenAgent: () => void;
  onOpenShortcuts?: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  kind?: "nav" | "file" | "action";
  fileType?: FileSummary["file_type"];
  run: () => void;
}

export function CommandPalette({
  open,
  files,
  onClose,
  onNavigate,
  onSelectFile,
  onToggleTheme,
  onSearchQuery,
  onOpenAgent,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useOverlayLayer({
    open,
    onEscape: onClose,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
  });

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const navItems: CommandItem[] = [
      { id: "act-agent", label: "Ask Shelf Agent", subtitle: "Open quick floating chat (⌘J)", kind: "action", run: onOpenAgent },
      { id: "nav-lib", label: "Go to Library", subtitle: "Browse files & folders", kind: "nav", run: () => onNavigate("library") },
      { id: "nav-search", label: "Go to Search", subtitle: "Hybrid text & semantic query", kind: "nav", run: () => onNavigate("search") },
      { id: "nav-chat", label: "Go to Chat & Sessions", subtitle: "Full conversation history & sessions", kind: "nav", run: () => onNavigate("chat") },
      { id: "nav-time", label: "Go to Timeline", subtitle: "Calendar & daily feed", kind: "nav", run: () => onNavigate("timeline") },
      { id: "nav-links", label: "Go to Smart Links", subtitle: "Interactive file graph", kind: "nav", run: () => onNavigate("links") },
      { id: "nav-manage", label: "Go to Manage", subtitle: "Storage, duplicates, audit & trash recovery", kind: "nav", run: () => onNavigate("manage") },
      { id: "nav-settings", label: "Go to Settings", subtitle: "Theme, AI engine & privacy", kind: "nav", run: () => onNavigate("settings") },
      { id: "act-theme", label: "Toggle Light / Dark Theme", subtitle: "Switch workspace appearance", kind: "action", run: onToggleTheme },
      ...(onOpenShortcuts
        ? [{ id: "act-shortcuts", label: "Keyboard shortcuts", subtitle: "View all shortcuts (?)", kind: "action" as const, run: onOpenShortcuts }]
        : []),
    ];

    const fileItems: CommandItem[] = files
      .filter((file) => !q || file.path.toLowerCase().includes(q) || (file.tags ?? []).some((t) => t.includes(q)))
      .slice(0, 6)
      .map((file) => ({
        id: `file-${file.id}`,
        label: fileName(file.path),
        subtitle: file.path,
        kind: "file",
        fileType: file.file_type,
        run: () => onSelectFile(file.id),
      }));

    const matchedNav = navItems.filter(
      (item) => !q || item.label.toLowerCase().includes(q) || (item.subtitle ?? "").toLowerCase().includes(q),
    );

    const searchEntry: CommandItem[] = q
      ? [
          {
            id: "run-search",
            label: `Search library for “${query.trim()}”`,
            subtitle: "Open hybrid retrieval results",
            kind: "action",
            run: () => onSearchQuery(query.trim()),
          },
        ]
      : [];

    return [...searchEntry, ...fileItems, ...matchedNav];
  }, [files, onNavigate, onOpenAgent, onOpenShortcuts, onSearchQuery, onSelectFile, onToggleTheme, query]);

  const iconForNav = (id: string) => {
    if (id === "act-agent") return <Sparkles size={15} />;
    if (id === "nav-lib") return <LayoutGrid size={15} />;
    if (id === "nav-search") return <Search size={15} />;
    if (id === "nav-chat") return <MessageSquare size={15} />;
    if (id === "nav-time") return <CalendarDays size={15} />;
    if (id === "nav-links") return <Network size={15} />;
    if (id === "nav-manage") return <Layers size={15} />;
    if (id === "nav-settings") return <Settings size={15} />;
    if (id === "act-shortcuts") return <Keyboard size={15} />;
    return <SunMoon size={15} />;
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((idx) => (items.length ? (idx + 1) % items.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((idx) => (items.length ? (idx - 1 + items.length) % items.length : 0));
      } else if (event.key === "Enter") {
        event.preventDefault();
        const chosen = items[activeIndex];
        if (chosen) {
          chosen.run();
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, items, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Quick jump and search"
            className="command-dialog"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
            style={{ transformOrigin: "center top" }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="command-input-row">
              <Search size={16} style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Jump to a file, view, or search your shelf…"
                aria-label="Command palette search"
                aria-controls="command-palette-list"
                aria-activedescendant={items[activeIndex] ? `command-item-${items[activeIndex].id}` : undefined}
              />
              <span className="kbd">ESC</span>
            </div>

            <div className="command-list shelf-scroll" id="command-palette-list" role="listbox" aria-label="Commands and files">
              {items.length === 0 ? (
                <p className="muted" style={{ padding: "18px 12px", textAlign: "center", fontSize: "0.84375rem" }}>
                  No matching commands or files.
                </p>
              ) : (
                items.map((item, idx) => (
                  <button
                    key={item.id}
                    id={`command-item-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`command-row${idx === activeIndex ? " command-row--active" : ""}`}
                    onPointerEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      {item.kind === "file" && item.fileType ? (
                        <KindBadge kind={item.fileType} size="sm" />
                      ) : (
                        <span style={{ color: "var(--ink-muted)", display: "inline-flex" }}>
                          {item.id === "run-search" ? <Search size={15} /> : iconForNav(item.id)}
                        </span>
                      )}
                      <span style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
                        <span className="truncate" style={{ fontWeight: 500, fontSize: "0.84375rem" }}>
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="muted truncate" style={{ fontSize: "0.72rem" }}>
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="label-sm" style={{ textTransform: "capitalize" }}>
                      {item.kind}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
