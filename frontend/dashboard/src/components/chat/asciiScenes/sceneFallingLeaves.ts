import { drawVerticalParticles, hash2d, mixRgb, type Rgb, type SceneFrameState } from "./asciiSceneTypes";

type LeafKind = "maple" | "ginkgo" | "birch";

interface LeafPalette {
  outer: Rgb;
  inner: Rgb;
  vein: Rgb;
}

const DARK_LEAVES: LeafPalette[] = [
  // Crimson Japanese maple
  { outer: { r: 176, g: 42, b: 36 }, inner: { r: 234, g: 92, b: 56 }, vein: { r: 124, g: 24, b: 22 } },
  // Burnt amber-vermilion
  { outer: { r: 196, g: 82, b: 28 }, inner: { r: 242, g: 146, b: 58 }, vein: { r: 138, g: 48, b: 18 } },
  // Golden ginkgo
  { outer: { r: 212, g: 158, b: 34 }, inner: { r: 250, g: 214, b: 92 }, vein: { r: 154, g: 102, b: 18 } },
  // Warm copper-russet
  { outer: { r: 162, g: 76, b: 42 }, inner: { r: 218, g: 132, b: 78 }, vein: { r: 112, g: 48, b: 24 } },
  // Soft muted sage leaf accent
  { outer: { r: 62, g: 116, b: 82 }, inner: { r: 116, g: 168, b: 124 }, vein: { r: 38, g: 78, b: 54 } },
];

const LIGHT_LEAVES: LeafPalette[] = [
  { outer: { r: 156, g: 34, b: 28 }, inner: { r: 214, g: 74, b: 42 }, vein: { r: 108, g: 20, b: 18 } },
  { outer: { r: 176, g: 68, b: 22 }, inner: { r: 224, g: 122, b: 42 }, vein: { r: 122, g: 42, b: 14 } },
  { outer: { r: 186, g: 132, b: 22 }, inner: { r: 228, g: 184, b: 58 }, vein: { r: 136, g: 88, b: 16 } },
  { outer: { r: 142, g: 62, b: 32 }, inner: { r: 196, g: 112, b: 62 }, vein: { r: 98, g: 42, b: 20 } },
  { outer: { r: 48, g: 102, b: 68 }, inner: { r: 88, g: 144, b: 102 }, vein: { r: 32, g: 68, b: 44 } },
];

interface FallingLeaf {
  baseX: number;
  baseY: number;
  depth: number; // 0 = soft far bokeh, 1 = crisp foreground
  size: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  rotSpeed: number;
  tiltFreq: number;
  phase: number;
  kind: LeafKind;
  paletteIndex: number;
}

const KINDS: LeafKind[] = ["maple", "ginkgo", "maple", "birch", "ginkgo"];

const LEAVES: FallingLeaf[] = Array.from({ length: 16 }, (_, i) => {
  const r1 = hash2d(i, 1.3);
  const r2 = hash2d(i, 4.7);
  const r3 = hash2d(i, 8.9);
  const depth = 0.2 + (i / 15) * 0.8;
  // Distribute gracefully along left/right wings with a couple drifting across open space
  const lane = i % 2 === 0 ? 0.05 + r1 * 0.28 : 0.67 + r1 * 0.28;
  return {
    baseX: i % 5 === 0 ? 0.12 + r1 * 0.76 : lane,
    baseY: r2,
    depth,
    size: 42 + depth * 40 + r3 * 12,
    fallSpeed: 0.02 + depth * 0.028 + r3 * 0.01,
    swayAmp: 26 + depth * 42,
    swayFreq: 0.5 + r2 * 0.45,
    rotSpeed: (r3 > 0.5 ? 1 : -1) * (0.24 + r1 * 0.34),
    tiltFreq: 0.6 + r2 * 0.5,
    phase: i * 1.49 + r3 * 4,
    kind: KINDS[i % KINDS.length],
    paletteIndex: i % DARK_LEAVES.length,
  };
});

interface OffscreenCache {
  farCanvas: HTMLCanvasElement;
  farCtx: CanvasRenderingContext2D;
}

const OFFSCREEN_CACHE = new WeakMap<CanvasRenderingContext2D, OffscreenCache>();

function getFarBuffer(ctx: CanvasRenderingContext2D, width: number, height: number): OffscreenCache {
  let cached = OFFSCREEN_CACHE.get(ctx);
  if (!cached) {
    const farCanvas = document.createElement("canvas");
    cached = { farCanvas, farCtx: farCanvas.getContext("2d") ?? ctx };
    OFFSCREEN_CACHE.set(ctx, cached);
  }
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (cached.farCanvas.width !== w || cached.farCanvas.height !== h) {
    cached.farCanvas.width = w;
    cached.farCanvas.height = h;
  }
  cached.farCtx.clearRect(0, 0, w, h);
  return cached;
}

function insideLeafShape(
  lx: number,
  ly: number,
  R: number,
  kind: LeafKind,
): { inside: boolean; rNorm: number; isVein: boolean } {
  const x = lx / R;
  const y = ly / R;

  if (kind === "ginkgo") {
    // Delicate short petiole anchored at the fan apex
    if (Math.abs(x) < 0.038 && y >= -0.02 && y <= 0.48) {
      return { inside: true, rNorm: 0.25, isVein: true };
    }
    // Iconic Japanese fan-shaped ginkgo biloba leaf with gentle center cleft
    const dy = y - 0.14;
    if (dy > 0.04) return { inside: false, rNorm: 1, isVein: false };
    const r = Math.hypot(x, dy);
    const spread = Math.abs(Math.atan2(x, -dy));
    if (spread > 1.08) return { inside: false, rNorm: 1, isVein: false };
    const notch = 1 - Math.exp(-Math.pow(spread / 0.13, 2)) * 0.2;
    const scallop = 1 + Math.sin(spread * 9) * 0.035;
    const edge = 0.96 * notch * scallop;
    if (r > edge) return { inside: false, rNorm: 1, isVein: false };
    const vein = r > 0.16 && Math.abs(Math.sin(spread * 10)) > 0.95;
    return { inside: true, rNorm: r / edge, isVein: vein };
  }

  if (kind === "birch") {
    // Graceful pointed oval leaf with delicate short stem
    if (Math.abs(x) < 0.035 && y >= 0.56 && y <= 0.94) {
      return { inside: true, rNorm: 0.35, isVein: true };
    }
    const envY = (y + 0.82) / 1.44;
    if (envY < 0 || envY > 1) return { inside: false, rNorm: 1, isVein: false };
    const halfW = 0.58 * Math.sin(Math.pow(envY, 0.72) * Math.PI);
    if (Math.abs(x) > halfW) return { inside: false, rNorm: 1, isVein: false };
    const vein = Math.abs(x) < 0.048 || Math.abs(Math.sin((envY * 7.5 - Math.abs(x) * 2.2) * Math.PI)) > 0.95;
    return { inside: true, rNorm: Math.abs(x) / Math.max(halfW, 0.05), isVein: vein };
  }

  // 5-lobe Japanese Maple leaf with short slender petiole below center
  if (Math.abs(x) < 0.036 && y >= 0.26 && y <= 0.84) {
    return { inside: true, rNorm: 0.3, isVein: true };
  }
  const r = Math.hypot(x, y - 0.12);
  const a = Math.atan2(y - 0.12, x);
  const up = a + Math.PI * 0.5;
  const palm = Math.max(
    Math.exp(-Math.pow(wrapAngle(up) / 0.44, 2)) * 1.0,
    Math.exp(-Math.pow(wrapAngle(up - 0.86) / 0.42, 2)) * 0.88,
    Math.exp(-Math.pow(wrapAngle(up + 0.86) / 0.42, 2)) * 0.88,
    Math.exp(-Math.pow(wrapAngle(up - 1.62) / 0.36, 2)) * 0.62,
    Math.exp(-Math.pow(wrapAngle(up + 1.62) / 0.36, 2)) * 0.62,
  );
  // Blend a fuller inner palm core so lobes connect organically instead of separating into needles
  const edge = Math.max(0.28, palm * 0.94);
  if (r > edge) return { inside: false, rNorm: 1, isVein: false };
  const vein =
    r > 0.12 &&
    (Math.abs(wrapAngle(up)) < 0.055 ||
      Math.abs(wrapAngle(up - 0.86)) < 0.05 ||
      Math.abs(wrapAngle(up + 0.86)) < 0.05);
  return { inside: true, rNorm: r / edge, isVein: vein };
}

function wrapAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function drawMosaicLeaf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rot: number,
  tilt: number,
  kind: LeafKind,
  pal: LeafPalette,
  cell: number,
  tile: number,
  alphaScale: number,
): void {
  const cosR = Math.cos(-rot);
  const sinR = Math.sin(-rot);
  const squashX = Math.max(0.46, Math.abs(Math.cos(tilt)));
  const span = Math.ceil((size * 1.12) / cell);

  for (let gy = -span; gy <= span; gy += 1) {
    const oy = gy * cell;
    for (let gx = -span; gx <= span; gx += 1) {
      const ox = gx * cell;
      const lx = (ox * cosR - oy * sinR) / squashX;
      const ly = ox * sinR + oy * cosR;
      const hit = insideLeafShape(lx, ly, size, kind);
      if (!hit.inside) continue;

      let col = mixRgb(pal.inner, pal.outer, hit.rNorm * 0.92);
      if (hit.isVein) col = mixRgb(col, pal.vein, 0.72);
      const alpha = Math.min(0.94, alphaScale * (0.76 + (1 - hit.rNorm) * 0.24));

      ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(2)})`;
      ctx.fillRect(cx + ox - tile * 0.5, cy + oy - tile * 0.5, tile, tile);
    }
  }
}

/**
 * Calm, refined falling Japanese maple, ginkgo & birch mosaic leaves with
 * bokeh depth blur for distant leaves, 3D tumbling foreshortening, gentle
 * breeze drift, and subtle pointer gust interaction. Zero clichés, zero grid.
 */
export function renderFallingLeavesScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact, ptr } = state;
  const palettes = isLight ? LIGHT_LEAVES : DARK_LEAVES;
  const far = getFarBuffer(ctx, width, height);
  const scale = compact ? 0.42 : Math.min(1.08, Math.max(0.75, width / 1440));
  const items = compact ? LEAVES.filter((_, idx) => idx % 3 === 0 || idx === LEAVES.length - 1) : LEAVES;
  let farFlushed = false;

  const flushFarBuffer = (): void => {
    if (farFlushed) return;
    farFlushed = true;
    ctx.save();
    ctx.filter = compact ? "blur(1.5px)" : "blur(3.2px)";
    ctx.globalAlpha = isLight ? 0.74 : 0.84;
    ctx.drawImage(far.farCanvas, 0, 0, width, height);
    ctx.restore();
  };

  // Fine vertical dust motes drifting softly in the breeze
  drawVerticalParticles(ctx, width, height, t, isLight, compact, isLight ? { r: 168, g: 112, b: 48 } : { r: 238, g: 196, b: 122 });

  for (let i = 0; i < items.length; i += 1) {
    const lf = items[i];
    const progress = (lf.baseY + t * lf.fallSpeed) % 1;
    let x = ((lf.baseX + t * 0.008 * (0.5 + lf.depth)) % 1) * width;
    x += Math.sin(t * lf.swayFreq + lf.phase) * lf.swayAmp * scale;
    const y = -88 * scale + progress * (height + 176 * scale);

    // Subtle pointer air-gust nudge
    if (ptr.active && !compact) {
      const dx = x - ptr.x;
      const dy = y - ptr.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 165) {
        const push = ((165 - dist) / 165) ** 1.6 * 36 * lf.depth;
        x += (dx / dist) * push;
      }
    }

    const rot = lf.phase + t * lf.rotSpeed;
    const tilt = lf.phase * 0.7 + t * lf.tiltFreq;
    const sz = lf.size * scale;
    const pal = palettes[lf.paletteIndex];
    const isFar = lf.depth < 0.56;

    const cell = compact ? 3.4 : isFar ? 4.6 : 4.2;
    const tile = compact ? 2.8 : isFar ? 3.9 : 3.5;
    const alphaScale = (isLight ? 0.84 : 0.9) * (isFar ? 0.54 + lf.depth * 0.34 : 0.8 + lf.depth * 0.2);

    // Keep far leaves subtle inside the bokeh buffer, foreground leaves razor crisp
    if (isFar) {
      drawMosaicLeaf(far.farCtx, x, y, sz, rot, tilt, lf.kind, pal, cell, tile, alphaScale);
    } else {
      flushFarBuffer();
      drawMosaicLeaf(ctx, x, y, sz, rot, tilt, lf.kind, pal, cell, tile, alphaScale);
    }
  }

  flushFarBuffer();
}
