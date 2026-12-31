import { RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { SPRING_SNAPPY } from "../../lib/motion";

interface PendingDeleteOverlayProps {
  entry: PendingDeleteEntry;
  label: string;
  compact?: boolean;
  onUndo: () => void;
}

const RING_RADIUS = 17;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const COMPACT_RADIUS = 10;
const COMPACT_CIRCUMFERENCE = 2 * Math.PI * COMPACT_RADIUS;

function computeSecondsLeft(entry: PendingDeleteEntry): number {
  const remaining = entry.startedAt + entry.durationMs - Date.now();
  return Math.max(1, Math.ceil(remaining / 1000));
}

/**
 * Anchors a razor-sharp Undo button + SVG countdown ring directly on top of
 * a shaking, progressively blurring file or folder icon.
 */
export function PendingDeleteOverlay({
  entry,
  label,
  compact = false,
  onUndo,
}: PendingDeleteOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(() => computeSecondsLeft(entry));

  useEffect(() => {
    setSecondsLeft(computeSecondsLeft(entry));
    const intervalId = window.setInterval(() => {
      setSecondsLeft(computeSecondsLeft(entry));
    }, 200);
    return () => window.clearInterval(intervalId);
  }, [entry]);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onUndo();
  };

  const durationStyle = {
    "--delete-duration": `${entry.durationMs}ms`,
  } as CSSProperties;

  if (compact) {
    return (
      <motion.button
        type="button"
        className="pending-delete-undo pending-delete-undo--compact pressable"
        style={{
          ...durationStyle,
          "--ring-circumference": `${COMPACT_CIRCUMFERENCE}px`,
        } as CSSProperties}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={SPRING_SNAPPY}
        aria-label={`Undo delete ${label} (${secondsLeft}s remaining)`}
        onClick={handleClick}
      >
        <span className="pending-delete-ring-wrap pending-delete-ring-wrap--compact" aria-hidden="true">
          <svg
            className="pending-delete-ring"
            width="24"
            height="24"
            viewBox="0 0 24 24"
          >
            <circle className="pending-delete-ring-track" cx="12" cy="12" r={COMPACT_RADIUS} />
            <circle
              className="pending-delete-ring-progress"
              cx="12"
              cy="12"
              r={COMPACT_RADIUS}
              strokeDasharray={COMPACT_CIRCUMFERENCE}
            />
          </svg>
          <RotateCcw size={10} strokeWidth={2.4} className="pending-delete-icon" />
        </span>
        <span className="pending-delete-undo-compact-label tabular">Undo {secondsLeft}s</span>
      </motion.button>
    );
  }

  return (
    <motion.div
      className="pending-delete-overlay"
      style={durationStyle}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={SPRING_SNAPPY}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="pending-delete-undo pressable"
        style={{ "--ring-circumference": `${RING_CIRCUMFERENCE}px` } as CSSProperties}
        aria-label={`Undo delete ${label} (${secondsLeft}s remaining)`}
        onClick={handleClick}
      >
        <span className="pending-delete-ring-wrap" aria-hidden="true">
          <svg className="pending-delete-ring" width="40" height="40" viewBox="0 0 40 40">
            <circle className="pending-delete-ring-track" cx="20" cy="20" r={RING_RADIUS} />
            <circle
              className="pending-delete-ring-progress"
              cx="20"
              cy="20"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
            />
          </svg>
          <RotateCcw size={15} strokeWidth={2.2} className="pending-delete-icon" />
        </span>
        <span className="pending-delete-undo-copy">
          <span className="pending-delete-undo-label">Undo</span>
          <span className="pending-delete-undo-timer tabular">{secondsLeft}s</span>
        </span>
      </button>
    </motion.div>
  );
}
