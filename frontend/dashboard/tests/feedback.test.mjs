import assert from "node:assert/strict";
import test from "node:test";
import { computeBackoffDelay } from "../src/lib/retry.ts";
import { formatRelativeUpdated } from "../src/lib/format.ts";

test("backoff delay grows exponentially and applies jitter bounds", () => {
  assert.equal(computeBackoffDelay(0, 200, 2000, () => 0), 100);
  assert.equal(computeBackoffDelay(0, 200, 2000, () => 1), 200);
  assert.equal(computeBackoffDelay(1, 200, 2000, () => 1), 400);
  assert.equal(computeBackoffDelay(2, 200, 2000, () => 1), 800);
  assert.equal(computeBackoffDelay(10, 200, 2000, () => 1), 2000);
  assert.ok(computeBackoffDelay(1, 200, 2000, () => 0.5) >= 200);
});

test("relative updated labels stay human-readable", () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeUpdated(now, now), "just now");
  assert.equal(formatRelativeUpdated(now - 12_000, now), "12s ago");
  assert.equal(formatRelativeUpdated(now - 5 * 60_000, now), "5m ago");
  assert.equal(formatRelativeUpdated(now - 3 * 3_600_000, now), "3h ago");
  assert.equal(formatRelativeUpdated(now - 2 * 86_400_000, now), "2d ago");
});
