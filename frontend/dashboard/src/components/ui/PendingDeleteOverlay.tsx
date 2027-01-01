import { gsap } from "gsap";
import { RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { prefersReducedMotion, SPRING_SNAPPY } from "../../lib/motion";

interface PendingDeleteOverlayProps {
  entry: PendingDeleteEntry;
  label: string;
  compact?: boolean;
  /** Counter-animates the pill so Undo stays still while its card/row shakes. */
  shakeCounter?: "card" | "row";
  onUndo: () => void;
}

const RING_RADIUS = 17;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const COMPACT_RADIUS = 10;
const COMPACT_CIRCUMFERENCE = 2 * Math.PI * COMPACT_RADIUS;

function secondsFromRemaining(remainingMs: number): number {
  return Math.max(1, Math.ceil(remainingMs / 1000));
}

function computeRemainingMs(entry: PendingDeleteEntry): number {
  return Math.max(0, entry.startedAt + entry.durationMs - Date.now());
}

/**
 * Anchors a razor-sharp Undo button + SVG countdown ring on top of a deleting
 * card or row while its pixel-mosaic canvas animates beneath it.
 *
 * A single GSAP timeline drains the ring and updates the seconds label so
 * both stay frame-locked to the deletion grace window.
 */
export function PendingDeleteOverlay({
  entry,
  label,
  compact = false,
  shakeCounter,
  onUndo,
}: PendingDeleteOverlayProps) {
  const counterClass =
    shakeCounter === "card"
      ? " pending-delete-counter-shake"
      : shakeCounter === "row"
        ? " pending-delete-counter-row"
        : "";
  // A scale tween would take over the transform and cancel the CSS shake counter.
  const enterExit = shakeCounter
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : compact
      ? {
          initial: { opacity: 0, scale: 0.9 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.9 },
        }
      : {
          initial: { opacity: 0, scale: 0.92 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.92 },
        };
  const ringRef = useRef<SVGCircleElement>(null);
  const [secondsLeft, setSecondsLeft] = useState(() => secondsFromRemaining(computeRemainingMs(entry)));
  const circumference = compact ? COMPACT_CIRCUMFERENCE : RING_CIRCUMFERENCE;

  useEffect(() => {
    const totalMs = Math.max(1, entry.durationMs);
    const remainingMs = computeRemainingMs(entry);
    const elapsedFraction = Math.min(1, Math.max(0, (totalMs - remainingMs) / totalMs));
    setSecondsLeft(secondsFromRemaining(remainingMs));

    const timeline = gsap.timeline();
    const ring = ringRef.current;
    if (ring) {
      gsap.set(ring, { strokeDashoffset: elapsedFraction * circumference });
      if (!prefersReducedMotion()) {
        timeline.to(
          ring,
          {
            strokeDashoffset: circumference,
            duration: remainingMs / 1000,
            ease: "none",
          },
          0,
        );
      }
    }

    const countdown = { remainingMs };
    timeline.to(
      countdown,
      {
        remainingMs: 0,
        duration: remainingMs / 1000,
        ease: "none",
        onUpdate: () => {
          setSecondsLeft(secondsFromRemaining(countdown.remainingMs));
        },
      },
      0,
    );

    return () => {
      timeline.kill();
    };
  }, [circumference, entry]);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onUndo();
  };

  if (compact) {
    return (
      <motion.button
        type="button"
        className={`pending-delete-undo pending-delete-undo--compact pressable${counterClass}`}
        {...enterExit}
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
              ref={ringRef}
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
      className={`pending-delete-overlay${counterClass}`}
      {...enterExit}
      transition={SPRING_SNAPPY}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="pending-delete-undo pressable"
        aria-label={`Undo delete ${label} (${secondsLeft}s remaining)`}
        onClick={handleClick}
      >
        <span className="pending-delete-ring-wrap" aria-hidden="true">
          <svg className="pending-delete-ring" width="40" height="40" viewBox="0 0 40 40">
            <circle className="pending-delete-ring-track" cx="20" cy="20" r={RING_RADIUS} />
            <circle
              ref={ringRef}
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
