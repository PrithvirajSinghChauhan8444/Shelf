import { Cloud, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { extensionOf, fileName, formatBytes, formatShortDate, shortHash } from "../../lib/format";
import { glassPanelVariants } from "../../lib/motion";
import type { FileDetails, FileSummary } from "../../types";
import { KindBadge, kindLabel } from "./KindBadge";

interface HoverState {
  file: FileSummary | FileDetails;
  x: number;
  y: number;
  origin: string;
}

const CARD_WIDTH = 288;
const CARD_EST_HEIGHT = 276;

/**
 * Shared hover-card hook (desktop fine pointers only) replacing the permanently
 * docked Inspector pane. Hovering a card calmly materializes a floating details
 * preview beside it without squeezing the workspace.
 */
export function useFileHoverCard(delayMs = 280) {
  const timerRef = useRef<number | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hideHover = useCallback(() => {
    clearTimer();
    setHover(null);
  }, [clearTimer]);

  const showHover = useCallback(
    (file: FileSummary | FileDetails, target: HTMLElement | null) => {
      if (!target) return;
      if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches) {
        return;
      }
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        const rect = target.getBoundingClientRect();
        const gap = 12;
        const fitsRight = rect.right + gap + CARD_WIDTH < window.innerWidth - 12;
        const x = fitsRight
          ? rect.right + gap
          : Math.max(12, rect.left - gap - CARD_WIDTH);
        const y = Math.min(
          Math.max(12, rect.top),
          window.innerHeight - CARD_EST_HEIGHT - 12,
        );
        const origin = fitsRight ? "top left" : "top right";
        setHover({ file, x, y, origin });
      }, delayMs);
    },
    [clearTimer, delayMs],
  );

  useEffect(() => {
    const dismiss = () => hideHover();
    window.addEventListener("scroll", dismiss, { passive: true, capture: true });
    window.addEventListener("keydown", dismiss);
    return () => {
      clearTimer();
      window.removeEventListener("scroll", dismiss, { capture: true });
      window.removeEventListener("keydown", dismiss);
    };
  }, [clearTimer, hideHover]);

  return { hover, showHover, hideHover };
}

interface FileHoverCardProps {
  hover: HoverState | null;
}

export function FileHoverCard({ hover }: FileHoverCardProps) {
  if (typeof document === "undefined") return null;

  const file = hover?.file;
  const full = file && "metadata" in file ? file : null;
  const metaPairs = full ? Object.entries(full.metadata).slice(0, 3) : [];

  return createPortal(
    <AnimatePresence>
      {hover && file && (
        <motion.div
          role="tooltip"
          className="hover-detail-card popover-surface"
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={glassPanelVariants}
          style={{
            left: hover.x,
            top: hover.y,
            width: CARD_WIDTH,
            transformOrigin: hover.origin,
            pointerEvents: "none",
          }}
        >
          <div className="hover-detail-head">
            <KindBadge kind={file.file_type} size="sm" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <p className="truncate" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                {fileName(file.path)}
              </p>
              <p className="muted tabular truncate" style={{ fontSize: "0.7rem" }}>
                {kindLabel(file.file_type)} · {formatBytes(file.size_bytes)} · {formatShortDate(file.captured_at)}
              </p>
            </div>
            <span className="ext-chip">{extensionOf(file.path)}</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {!file.privacy || file.privacy === "local" ? (
              <span className="signal-pill signal-pill--safe" style={{ height: 21, fontSize: "0.68rem" }}>
                <ShieldCheck size={11} aria-hidden="true" />
                Local only
              </span>
            ) : file.privacy === "cloud_allowed" ? (
              <span className="signal-pill signal-pill--review" style={{ height: 21, fontSize: "0.68rem" }}>
                <Cloud size={11} aria-hidden="true" />
                Cloud ok
              </span>
            ) : (
              <span className="signal-pill" style={{ height: 21, fontSize: "0.68rem" }}>
                <Lock size={11} aria-hidden="true" />
                AI excluded
              </span>
            )}
            <span className="mono muted" style={{ fontSize: "0.66rem" }}>
              {shortHash(file.content_hash)}
            </span>
          </div>

          {(full?.ai_summary || file.snippet) && (
            <p className="secondary" style={{ fontSize: "0.76rem", lineHeight: 1.45 }}>
              {full?.ai_summary ?? file.snippet}
            </p>
          )}

          {metaPairs.length > 0 && (
            <dl className="meta-grid" style={{ paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
              {metaPairs.map(([key, value]) => (
                <div key={key} className="meta-row">
                  <dt style={{ fontSize: "0.68rem" }}>{key.replace(/_/g, " ")}</dt>
                  <dd className="tabular" style={{ fontSize: "0.72rem" }}>{String(value ?? "—")}</dd>
                </div>
              ))}
            </dl>
          )}

          {(file.tags ?? []).length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {(file.tags ?? []).slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="tag-chip"
                  style={{ height: 20, padding: "0 7px", fontSize: "0.65rem" }}
                >
                  {full?.tag_sources?.[tag] === "ai" && <Sparkles size={9} aria-hidden="true" />}
                  {tag}
                </span>
              ))}
            </div>
          )}

          <p className="mono muted truncate" style={{ fontSize: "0.64rem", paddingTop: 6, borderTop: "1px solid var(--border-subtle)" }}>
            {file.path}
          </p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
