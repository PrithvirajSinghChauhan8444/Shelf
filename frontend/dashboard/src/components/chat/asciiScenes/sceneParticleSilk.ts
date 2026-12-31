import {
  drawVerticalParticles,
  hash2d,
  mixRgb,
  type Rgb,
  type SceneFrameState,
} from "./asciiSceneTypes";

interface OffscreenCache {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const OFFSCREEN_CACHE = new WeakMap<CanvasRenderingContext2D, OffscreenCache>();

function getOffscreen(ctx: CanvasRenderingContext2D, width: number, height: number): OffscreenCache {
  let cached = OFFSCREEN_CACHE.get(ctx);
  if (!cached) {
    const canvas = document.createElement("canvas");
    cached = { canvas, ctx: canvas.getContext("2d") ?? ctx };
    OFFSCREEN_CACHE.set(ctx, cached);
  }
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (cached.canvas.width !== w || cached.canvas.height !== h) {
    cached.canvas.width = w;
    cached.canvas.height = h;
  }
  cached.ctx.clearRect(0, 0, w, h);
  return cached;
}

const DARK_LOW: Rgb = { r: 72, g: 126, b: 248 };
const DARK_MID: Rgb = { r: 44, g: 214, b: 196 };
const DARK_HIGH: Rgb = { r: 162, g: 118, b: 255 };
const DARK_PEAK: Rgb = { r: 238, g: 244, b: 255 };

const LIGHT_LOW: Rgb = { r: 38, g: 78, b: 204 };
const LIGHT_MID: Rgb = { r: 14, g: 138, b: 134 };
const LIGHT_HIGH: Rgb = { r: 108, g: 58, b: 202 };
const LIGHT_PEAK: Rgb = { r: 20, g: 26, b: 42 };

/**
 * High-resolution 3D perspective particle wave sheet with internal glassmorphic
 * soft-blur depth glow, prism color drift, and rising vertical micro-sparks.
 */
export function renderParticleSilkScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact, ptr } = state;
  const off = getOffscreen(ctx, width, height);
  const sCtx = off.ctx;

  const cols = compact ? 36 : 96;
  const rows = compact ? 20 : 46;
  const cLow = isLight ? LIGHT_LOW : DARK_LOW;
  const cMid = isLight ? LIGHT_MID : DARK_MID;
  const cHigh = isLight ? LIGHT_HIGH : DARK_HIGH;
  const cPeak = isLight ? LIGHT_PEAK : DARK_PEAK;

  const ptrTilt = ptr.active && !compact ? (ptr.y / Math.max(height, 1) - 0.5) * 0.25 : 0;
  const horizonY = compact ? height * 0.58 : height * 0.74;
  const spreadX = width * (compact ? 1.28 : 1.54);
  const spreadZ = compact ? 20 : 40;

  for (let r = rows - 1; r >= 0; r -= 1) {
    const zNorm = r / Math.max(rows - 1, 1);
    const persp = 1 / (1 + zNorm * 1.9);
    const zWorld = zNorm * spreadZ;

    for (let c = 0; c < cols; c += 1) {
      const xNorm = c / Math.max(cols - 1, 1) - 0.5;
      const xWorld = xNorm * 12;

      const wave =
        Math.sin(xWorld * 0.62 + t * 0.75 + zWorld * 0.14) * 0.55 +
        Math.cos(xWorld * 0.34 - zWorld * 0.22 + t * 0.52) * 0.45;
      const crest = Math.max(0, Math.min(1, wave * 0.5 + 0.5));

      const sx = width * 0.5 + xNorm * spreadX * persp;
      const baseH = (compact ? 26 : 138) * persp;
      const sy = horizonY - (zNorm * (compact ? 28 : 240) * persp) + wave * baseH + ptrTilt * (zNorm - 0.5) * 140;

      let heroFade = 1;
      if (!compact) {
        const dx = (sx / Math.max(width, 1) - 0.5) / 0.34;
        const dy = (sy / Math.max(height, 1) - 0.44) / 0.25;
        heroFade = Math.min(1, Math.max(0.14, (dx * dx + dy * dy - 0.45) / 1.15));
      }

      const depthFade = 1 - zNorm * 0.68;
      const alpha = Math.min(0.92, (0.16 + crest * 0.7) * depthFade * heroFade);
      if (alpha < 0.03) continue;

      let col = crest < 0.5 ? mixRgb(cLow, cMid, crest * 2) : mixRgb(cMid, cHigh, (crest - 0.5) * 2);
      if (crest > 0.8) col = mixRgb(col, cPeak, (crest - 0.8) * 3.5);

      const dotSize = Math.max(1, (compact ? 1.2 : 1.85) * persp * (0.85 + crest * 0.5));
      sCtx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(3)})`;
      sCtx.fillRect(sx, sy, dotSize, dotSize);

      if (crest > 0.68 && hash2d(c, r) > 0.7) {
        const rise = ((t * 16 + hash2d(r, c) * 36) % 34) * persp;
        sCtx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(alpha * 0.55).toFixed(3)})`;
        sCtx.fillRect(sx, sy - rise, 1, 4 * persp + 1);
      }
    }
  }

  // Soft internal glassmorphic glow blur pass + sharp foreground particles
  ctx.save();
  ctx.filter = compact ? "blur(1.4px)" : "blur(2.6px)";
  ctx.globalAlpha = isLight ? 0.44 : 0.62;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = isLight ? 0.82 : 0.88;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  drawVerticalParticles(ctx, width, height, t, isLight, compact, cMid);
}
