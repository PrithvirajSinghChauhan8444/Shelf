import { useRef, type RefObject } from "react";
import type { PendingDeleteEntry } from "../../lib/usePendingDeletes";
import { usePixelDeleteCanvas } from "../../lib/usePixelDeleteCanvas";

interface PendingDeleteMosaicProps {
  entry: PendingDeleteEntry;
  sources?: ReadonlyArray<string | null | undefined>;
  seed: string;
  /** When set, the canvas overlays this data-file-row inside the table shell instead of filling its parent. */
  rowId?: number;
  shellRef?: RefObject<HTMLDivElement | null>;
  rightInset?: number;
}

/**
 * Canvas layer that turns a deleting card or row into a progressively coarser
 * pixel mosaic and bursts the sampled cells apart before deletion commits.
 */
export function PendingDeleteMosaic({
  entry,
  sources = [],
  seed,
  rowId,
  shellRef,
  rightInset,
}: PendingDeleteMosaicProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  usePixelDeleteCanvas({ canvasRef, entry, sources, seed, rowId, shellRef, rightInset });

  return (
    <canvas
      ref={canvasRef}
      className={`pending-delete-mosaic${rowId !== undefined ? " pending-delete-mosaic--row" : ""}`}
      aria-hidden="true"
    />
  );
}
