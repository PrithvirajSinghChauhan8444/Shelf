/**
 * Timing and particle math for the pending-delete diagonal black pixel wipe + burst.
 * Kept free of React/DOM APIs so the choreography can be unit tested in Node.
 */

export const PIXEL_DELETE_BURST_MAX_MS = 680;
export const PIXEL_DELETE_DEFAULT_RESTORE_MS = 360;
export const PIXEL_DELETE_MAX_DPR = 2;
export const PIXEL_DELETE_MAX_GRID_DIMENSION = 64;
export const PIXEL_DELETE_MAX_PARTICLE_DELAY = 0.16;
export const PIXEL_DELETE_WIPE_BLOCK_PX = 12;
export const PIXEL_DELETE_WIPE_BAND = 0.12;

const PIXEL_RESTORE_FADE_START = 0.65;

export interface PixelDeleteClock {
  startedAt: number;
  durationMs: number;
  restoring?: boolean;
  restoreStartedAt?: number;
  restoreDurationMs?: number;
}

export interface PixelDeletePhase {
  elapsedMs: number;
  remainingMs: number;
  progress: number;
  /** Overall canvas opacity (only fades at the tail of an undo restore). */
  reveal: number;
  /** Diagonal black-pixel sweep position from the thumbnail's top-left corner. */
  wipeProgress: number;
  burstProgress: number;
  isBursting: boolean;
  isRestoring: boolean;
  isFinished: boolean;
}

export interface PixelGrid {
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
}

export interface PixelBurstCell {
  col: number;
  row: number;
  dx: number;
  dy: number;
  spin: number;
  delay: number;
  scaleEnd: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(value: number): number {
  return 1 - Math.pow(1 - value, 3);
}

function smoothstep(value: number): number {
  return value * value * (3 - 2 * value);
}

export function pixelBurstDuration(durationMs: number): number {
  return Math.max(160, Math.min(PIXEL_DELETE_BURST_MAX_MS, durationMs * 0.3));
}

export function computePixelDeletePhase(clock: PixelDeleteClock, now = Date.now()): PixelDeletePhase {
  const durationMs = Math.max(1, clock.durationMs);
  const burstMs = pixelBurstDuration(durationMs);
  const preBurstDurationMs = Math.max(0, durationMs - burstMs);

  if (clock.restoring) {
    const restoreDurationMs = Math.max(
      1,
      clock.restoreDurationMs ?? PIXEL_DELETE_DEFAULT_RESTORE_MS,
    );
    const restoreStartedAt = clock.restoreStartedAt ?? now;
    const restoreElapsedMs = Math.min(restoreDurationMs, Math.max(0, now - restoreStartedAt));
    const progress = restoreElapsedMs / restoreDurationMs;
    const restoreBeganInBurst = restoreStartedAt >= clock.startedAt + preBurstDurationMs;
    const sweepAtUndo =
      restoreBeganInBurst || preBurstDurationMs <= 0
        ? 1
        : clamp01((restoreStartedAt - clock.startedAt) / preBurstDurationMs);
    // The wipe retreats smoothly toward the top-left corner, easing out so the
    // thumbnail resolves crisply instead of snapping between block sizes.
    const reverseEase = easeOutCubic(progress);
    const fadeProgress = clamp01(
      (progress - PIXEL_RESTORE_FADE_START) / (1 - PIXEL_RESTORE_FADE_START),
    );

    return {
      elapsedMs: restoreElapsedMs,
      remainingMs: Math.max(0, restoreDurationMs - restoreElapsedMs),
      progress,
      reveal: 1 - smoothstep(fadeProgress),
      wipeProgress: sweepAtUndo * (1 - reverseEase),
      burstProgress: 0,
      isBursting: false,
      isRestoring: true,
      isFinished: progress >= 1,
    };
  }

  const elapsedMs = Math.min(durationMs, Math.max(0, now - clock.startedAt));
  const wipeProgress = preBurstDurationMs > 0 ? clamp01(elapsedMs / preBurstDurationMs) : 1;
  const burstProgress =
    elapsedMs <= preBurstDurationMs ? 0 : clamp01((elapsedMs - preBurstDurationMs) / burstMs);

  return {
    elapsedMs,
    remainingMs: Math.max(0, durationMs - elapsedMs),
    progress: elapsedMs / durationMs,
    reveal: 1,
    wipeProgress,
    burstProgress,
    isBursting: burstProgress > 0,
    isRestoring: false,
    isFinished: elapsedMs >= durationMs,
  };
}

export function fitPixelGrid(width: number, height: number, cellSize: number): PixelGrid {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const minCell = Math.max(
    cellSize,
    safeWidth / PIXEL_DELETE_MAX_GRID_DIMENSION,
    safeHeight / PIXEL_DELETE_MAX_GRID_DIMENSION,
    1,
  );
  const cols = Math.max(1, Math.ceil(safeWidth / minCell));
  const rows = Math.max(1, Math.ceil(safeHeight / minCell));

  return {
    cols,
    rows,
    cellWidth: safeWidth / cols,
    cellHeight: safeHeight / rows,
  };
}

export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildPixelBurstCells(
  cols: number,
  rows: number,
  cellWidth: number,
  cellHeight: number,
  seed: string,
): PixelBurstCell[] {
  const random = createSeededRandom(hashSeed(`${seed}:${cols}x${rows}`));
  const cells: PixelBurstCell[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const normalizedX = (col + 0.5) / cols - 0.5;
      const normalizedY = (row + 0.5) / rows - 0.5;
      const radialLength = Math.hypot(normalizedX, normalizedY);
      const radialX = radialLength > 0.0001 ? normalizedX / radialLength : random() - 0.5;
      const radialY = radialLength > 0.0001 ? normalizedY / radialLength : random() - 0.5;
      const jitter = (random() - 0.5) * 0.95;
      const cos = Math.cos(jitter);
      const sin = Math.sin(jitter);
      const directedX = radialX * cos - radialY * sin;
      const directedY = radialX * sin + radialY * cos - 0.16;
      const distance =
        ((cellWidth + cellHeight) / 2) * (1.15 + random() * 2.4);

      cells.push({
        col,
        row,
        dx: directedX * distance,
        dy: directedY * distance,
        spin: (random() - 0.5) * Math.PI * 1.25,
        delay: random() * PIXEL_DELETE_MAX_PARTICLE_DELAY,
        scaleEnd: 0.32 + random() * 0.34,
      });
    }
  }

  return cells;
}

export function particleLocalProgress(
  burstProgress: number,
  delay: number,
  maxDelay = PIXEL_DELETE_MAX_PARTICLE_DELAY,
): number {
  if (burstProgress <= 0) return 0;
  if (burstProgress >= 1) return 1;
  const span = Math.max(0.0001, 1 - maxDelay);
  return clamp01((burstProgress - delay) / span);
}

export function particleOpacity(progress: number): number {
  if (progress <= 0.55) return 1;
  if (progress >= 1) return 0;
  return 1 - (progress - 0.55) / 0.45;
}
