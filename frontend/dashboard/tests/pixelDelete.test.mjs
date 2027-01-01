import assert from "node:assert/strict";
import test from "node:test";
import {
  PIXEL_DELETE_DEFAULT_RESTORE_MS,
  PIXEL_DELETE_MAX_GRID_DIMENSION,
  buildPixelBurstCells,
  computePixelDeletePhase,
  fitPixelGrid,
  particleLocalProgress,
  particleOpacity,
  pixelBurstDuration,
} from "../src/lib/pixelDelete.ts";

const CLOCK = { startedAt: 1_000, durationMs: 6_000 };

test("pixel delete phase sweeps diagonally and starts bursting only at the tail", () => {
  const preBurstMs = 6_000 - pixelBurstDuration(6_000);
  const start = computePixelDeletePhase(CLOCK, 1_000);
  assert.equal(start.elapsedMs, 0);
  assert.equal(start.wipeProgress, 0);
  assert.equal(start.reveal, 1);
  assert.equal(start.burstProgress, 0);
  assert.equal(start.isBursting, false);

  const quarter = computePixelDeletePhase(CLOCK, 1_000 + preBurstMs * 0.25);
  assert.equal(quarter.isBursting, false);
  assert.ok(quarter.wipeProgress > 0.2 && quarter.wipeProgress < 0.3);

  const burstStart = computePixelDeletePhase(CLOCK, 1_000 + preBurstMs);
  assert.equal(burstStart.isBursting, false);
  assert.equal(burstStart.wipeProgress, 1);
  assert.equal(burstStart.burstProgress, 0);

  const burstMid = computePixelDeletePhase(CLOCK, 1_000 + 6_000 - 340);
  assert.equal(burstMid.isBursting, true);
  assert.equal(burstMid.wipeProgress, 1);
  assert.ok(burstMid.burstProgress > 0.4 && burstMid.burstProgress < 0.6);

  const finished = computePixelDeletePhase(CLOCK, 1_000 + 6_000);
  assert.equal(finished.isFinished, true);
  assert.equal(finished.burstProgress, 1);
  assert.equal(finished.remainingMs, 0);
});

test("diagonal wipe progress advances continuously through the pre-burst window", () => {
  const preBurstMs = 6_000 - pixelBurstDuration(6_000);
  let previous = -1;
  for (let step = 0; step <= 20; step += 1) {
    const phase = computePixelDeletePhase(CLOCK, 1_000 + (preBurstMs * step) / 20);
    assert.ok(phase.wipeProgress >= previous);
    previous = phase.wipeProgress;
  }
  assert.equal(previous, 1);
});

test("undo restore smoothly retreats the black pixel wipe and fades to high-res", () => {
  const restoreDurationMs = PIXEL_DELETE_DEFAULT_RESTORE_MS;
  const preBurstMs = 6_000 - pixelBurstDuration(6_000);
  const undoAt = CLOCK.startedAt + 3_000;
  const restoreClock = {
    ...CLOCK,
    restoring: true,
    restoreStartedAt: undoAt,
    restoreDurationMs,
  };
  const expectedSweepAtUndo = 3_000 / preBurstMs;
  const restoreStart = computePixelDeletePhase(restoreClock, undoAt);
  const restoreMid = computePixelDeletePhase(
    restoreClock,
    undoAt + restoreDurationMs / 2,
  );
  const restoreNearEnd = computePixelDeletePhase(
    restoreClock,
    undoAt + restoreDurationMs - 20,
  );
  const restoreDone = computePixelDeletePhase(restoreClock, undoAt + restoreDurationMs);

  assert.equal(restoreStart.isRestoring, true);
  assert.equal(restoreStart.isBursting, false);
  assert.equal(restoreStart.reveal, 1);
  assert.ok(Math.abs(restoreStart.wipeProgress - expectedSweepAtUndo) < 0.0001);
  assert.ok(restoreMid.wipeProgress < restoreStart.wipeProgress);
  assert.ok(restoreMid.wipeProgress > 0);
  assert.ok(restoreMid.wipeProgress < restoreStart.wipeProgress * 0.2);
  assert.equal(restoreMid.reveal, 1);
  assert.ok(restoreNearEnd.reveal < 1 && restoreNearEnd.wipeProgress < restoreMid.wipeProgress);
  assert.equal(restoreDone.wipeProgress, 0);
  assert.equal(restoreDone.reveal, 0);
  assert.equal(restoreDone.burstProgress, 0);
  assert.equal(restoreDone.isFinished, true);

  let previousSweep = Infinity;
  let previousReveal = Infinity;
  for (let step = 0; step <= 40; step += 1) {
    const phase = computePixelDeletePhase(
      restoreClock,
      undoAt + (restoreDurationMs * step) / 40,
    );
    assert.ok(phase.wipeProgress <= previousSweep + 1e-9);
    assert.ok(phase.reveal <= previousReveal + 1e-9);
    previousSweep = phase.wipeProgress;
    previousReveal = phase.reveal;
  }

  const burstUndoAt = CLOCK.startedAt + 5_600;
  const burstRestore = computePixelDeletePhase(
    {
      ...CLOCK,
      restoring: true,
      restoreStartedAt: burstUndoAt,
      restoreDurationMs,
    },
    burstUndoAt,
  );
  assert.equal(burstRestore.wipeProgress, 1);
  assert.equal(burstRestore.isBursting, false);
  const burstRestoreMid = computePixelDeletePhase(
    { ...CLOCK, restoring: true, restoreStartedAt: burstUndoAt, restoreDurationMs },
    burstUndoAt + restoreDurationMs / 2,
  );
  assert.ok(burstRestoreMid.wipeProgress > 0 && burstRestoreMid.wipeProgress < 0.2);
});

test("fitPixelGrid caps oversized rows while keeping cells square-ish", () => {
  const card = fitPixelGrid(232, 230, 6);
  assert.equal(card.cols, 39);
  assert.equal(card.rows, 39);
  assert.ok(Math.abs(card.cellWidth - card.cellHeight) < 1);

  const row = fitPixelGrid(1_000, 44, 6);
  assert.equal(row.cols, PIXEL_DELETE_MAX_GRID_DIMENSION);
  assert.equal(row.rows, 3);
  assert.equal(Math.round(row.cols * row.cellWidth), 1_000);
  assert.equal(Math.round(row.rows * row.cellHeight), 44);
});

test("burst cells are deterministic, bounded, and animate over the burst window", () => {
  const first = buildPixelBurstCells(9, 9, 26, 26, "photo-1");
  const second = buildPixelBurstCells(9, 9, 26, 26, "photo-1");
  const different = buildPixelBurstCells(9, 9, 26, 26, "photo-2");

  assert.equal(first.length, 81);
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, different);
  assert.ok(first.every((cell) => cell.delay >= 0 && cell.delay <= 0.16));
  assert.ok(first.every((cell) => cell.scaleEnd > 0 && cell.scaleEnd < 1));

  assert.equal(particleLocalProgress(0, 0.2), 0);
  assert.equal(particleLocalProgress(1, 0.2), 1);
  assert.ok(particleLocalProgress(0.5, 0.08) > 0);
  assert.equal(particleOpacity(0), 1);
  assert.ok(particleOpacity(0.8) < 1 && particleOpacity(0.8) > 0);
  assert.equal(particleOpacity(1), 0);
});
