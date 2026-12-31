import {
  ExternalLink,
  Heart,
  History,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { extensionOf, fileName, formatBytes, formatShortDate, shortHash } from "../../lib/format";
import { SPRING_SMOOTH } from "../../lib/motion";
import type { FileDetails } from "../../types";
import { KindBadge, kindLabel } from "../ui/KindBadge";
import { Tooltip } from "../ui/Tooltip";

interface PreviewDialogProps {
  file: FileDetails | null;
  onClose: () => void;
  onAskAboutFile: (fileId: number) => void;
  onUpdateNotes: (fileId: number, notes: string) => void;
  onToggleFavorite: (fileId: number) => void;
  onAddTag: (fileId: number, tag: string) => void;
  onRemoveTag: (fileId: number, tag: string) => void;
  onRegenerateThumbnail: (fileId: number) => void;
  onTrashFile: (fileId: number) => void;
  onShare: (fileId: number) => void;
}

/**
 * Solid neutral 24px media preview & full inspector dialog (explicitly NO
 * backdrop-filter inside large preview dialogs per frontend/design.md).
 */
export function PreviewDialog({
  file,
  onClose,
  onAskAboutFile,
  onUpdateNotes,
  onToggleFavorite,
  onAddTag,
  onRemoveTag,
  onRegenerateThumbnail,
  onTrashFile,
  onShare,
}: PreviewDialogProps) {
  const [notes, setNotes] = useState("");
  const [newTag, setNewTag] = useState("");

  useEffect(() => {
    setNotes(file?.notes ?? "");
    setNewTag("");
  }, [file?.id, file?.notes]);

  useEffect(() => {
    if (!file) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [file, onClose]);

  const submitTag = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = newTag.trim().toLowerCase().replace(/^#/, "");
    if (!cleaned || !file) return;
    onAddTag(file.id, cleaned);
    setNewTag("");
  };

  return (
    <AnimatePresence>
      {file && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={fileName(file.path)}
            className="preview-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={SPRING_SMOOTH}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="preview-dialog-header">
              <div className="preview-dialog-title">
                <KindBadge kind={file.file_type} size="lg" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h2 className="truncate">{fileName(file.path)}</h2>
                    <span className="ext-chip">{extensionOf(file.path)}</span>
                  </div>
                  <p className="muted tabular truncate" style={{ fontSize: "0.76rem" }}>
                    {kindLabel(file.file_type)} · {formatBytes(file.size_bytes)} · {formatShortDate(file.captured_at)}
                  </p>
                </div>
              </div>

              <div className="preview-dialog-actions">
                <Tooltip content={file.favorite ? "Remove favorite" : "Favorite"}>
                  <button
                    type="button"
                    className="btn btn--icon btn--sm btn--ghost pressable"
                    aria-label="Toggle favorite"
                    aria-pressed={Boolean(file.favorite)}
                    onClick={() => onToggleFavorite(file.id)}
                  >
                    <Heart
                      size={15}
                      fill={file.favorite ? "var(--risk)" : "none"}
                      stroke={file.favorite ? "var(--risk)" : "currentColor"}
                    />
                  </button>
                </Tooltip>
                <button
                  type="button"
                  className="btn btn--sm btn--primary pressable"
                  onClick={() => {
                    onClose();
                    onAskAboutFile(file.id);
                  }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  Ask
                </button>
                <button
                  type="button"
                  className="btn btn--sm pressable"
                  onClick={() => onShare(file.id)}
                >
                  <Share2 size={13} aria-hidden="true" />
                  Share
                </button>
                <button
                  type="button"
                  className="btn btn--sm pressable"
                  onClick={() => onRegenerateThumbnail(file.id)}
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  Thumb
                </button>
                <Tooltip content="Move to Trash">
                  <button
                    type="button"
                    className="btn btn--icon btn--sm btn--ghost pressable"
                    aria-label="Move to Trash"
                    style={{ color: "var(--risk)" }}
                    onClick={() => {
                      onTrashFile(file.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </Tooltip>
                <Tooltip content="Close (Esc)">
                  <button
                    type="button"
                    className="btn btn--icon btn--sm btn--ghost pressable"
                    aria-label="Close preview"
                    onClick={onClose}
                  >
                    <X size={16} />
                  </button>
                </Tooltip>
              </div>
            </header>

            <div className="preview-dialog-body">
              <div className="preview-stage">
                {file.thumbnail_url ? (
                  <img src={file.thumbnail_url} alt={fileName(file.path)} />
                ) : (
                  <KindBadge kind={file.file_type} size="lg" />
                )}
              </div>

              <div className="preview-side shelf-scroll">
                {file.ai_summary && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <span className="label-sm">Summary</span>
                    <p className="secondary" style={{ fontSize: "0.84375rem", lineHeight: 1.55 }}>
                      {file.ai_summary}
                    </p>
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 14, borderTop: "1px solid var(--border-subtle)" }}>
                  <span className="label-sm">Tags</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {file.tags.map((tag) => (
                      <span key={tag} className={`tag-chip${file.tag_sources?.[tag] === "ai" ? " tag-chip--ai" : ""}`}>
                        {file.tag_sources?.[tag] === "ai" && <Sparkles size={10} aria-hidden="true" />}
                        {tag}
                        <button
                          type="button"
                          aria-label={`Remove tag ${tag}`}
                          onClick={() => onRemoveTag(file.id, tag)}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <form onSubmit={submitTag} style={{ display: "flex", gap: 6 }}>
                    <input
                      type="text"
                      className="input"
                      value={newTag}
                      onChange={(event) => setNewTag(event.target.value)}
                      placeholder="Add tag…"
                      aria-label="Add tag"
                      style={{ height: 30, fontSize: "0.78rem" }}
                    />
                    <button
                      type="submit"
                      className="btn btn--sm btn--icon pressable"
                      aria-label="Add tag"
                      style={{ height: 30, width: 30, borderRadius: "var(--r-md)" }}
                    >
                      <Plus size={13} />
                    </button>
                  </form>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 14, borderTop: "1px solid var(--border-subtle)" }}>
                  <span className="label-sm">File Details</span>
                  <dl className="meta-grid">
                    <div className="meta-row">
                      <dt>Path</dt>
                      <dd className="mono">{file.path}</dd>
                    </div>
                    <div className="meta-row">
                      <dt>BLAKE3</dt>
                      <dd className="mono">{shortHash(file.content_hash)}</dd>
                    </div>
                    {Object.entries(file.metadata).map(([key, value]) => (
                      <div key={key} className="meta-row">
                        <dt>{key.replace(/_/g, " ")}</dt>
                        <dd className="tabular">{String(value ?? "—")}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {file.versions && file.versions.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 14, borderTop: "1px solid var(--border-subtle)" }}>
                    <span className="label-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <History size={12} aria-hidden="true" />
                      Document History
                    </span>
                    {file.versions.map((ver) => (
                      <div
                        key={ver.version}
                        style={{
                          padding: "8px 10px",
                          borderRadius: "var(--r-md)",
                          background: "var(--item)",
                          display: "flex",
                          flexDirection: "column",
                          gap: 2,
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem" }}>
                          <span style={{ fontWeight: 600 }}>v{ver.version}</span>
                          <span className="muted tabular">{formatShortDate(ver.saved_at)}</span>
                        </div>
                        <span className="muted" style={{ fontSize: "0.74rem" }}>{ver.note}</span>
                        <span className="mono muted" style={{ fontSize: "0.68rem" }}>
                          {ver.hash_prefix} · {formatBytes(ver.size_bytes)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 14, borderTop: "1px solid var(--border-subtle)" }}>
                  <label htmlFor="preview-inline-notes" className="label-sm">
                    Personal Notes
                  </label>
                  <textarea
                    id="preview-inline-notes"
                    className="textarea"
                    value={notes}
                    onChange={(event) => {
                      setNotes(event.target.value);
                      onUpdateNotes(file.id, event.target.value);
                    }}
                    placeholder="Add local context or reminders for this file…"
                  />
                </div>

                <button
                  type="button"
                  className="btn btn--sm pressable"
                  onClick={onClose}
                  style={{ alignSelf: "flex-start" }}
                >
                  <ExternalLink size={13} aria-hidden="true" />
                  Open externally
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
