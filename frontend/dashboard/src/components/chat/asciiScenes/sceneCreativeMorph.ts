import { drawVerticalParticles, hash2d, mixRgb, type Rgb, type SceneFrameState } from "./asciiSceneTypes";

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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return k * k * (3 - 2 * k);
}

const DARK_STOPS: Rgb[] = [
  { r: 108, g: 146, b: 255 },
  { r: 44, g: 212, b: 204 },
  { r: 162, g: 122, b: 255 },
  { r: 236, g: 242, b: 252 },
];

const LIGHT_STOPS: Rgb[] = [
  { r: 42, g: 82, b: 212 },
  { r: 14, g: 138, b: 134 },
  { r: 108, g: 58, b: 204 },
  { r: 22, g: 26, b: 36 },
];

function samplePalette(stops: Rgb[], phase: number): Rgb {
  const len = stops.length;
  const w = ((phase % len) + len) % len;
  const i0 = Math.floor(w);
  const i1 = (i0 + 1) % len;
  const f = w - i0;
  return mixRgb(stops[i0], stops[i1], f * f * (3 - 2 * f));
}

/**
 * High-resolution morphing pixel-dithered wave silhouettes with internal
 * glassmorphic soft-blur glow pass, smooth chromatic drift, horizontal dissolve
 * streams, and fine vertical micro-particles.
 */
export function renderCreativeMorphScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact, ptr } = state;
  const cell = compact ? 5.5 : 7;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;

  const off = getOffscreen(ctx, width, height);
  const mCtx = off.ctx;
  const stops = isLight ? LIGHT_STOPS : DARK_STOPS;

  const cycle = (t * 0.085) % 1;
  const dissolve = Math.pow(0.5 - 0.5 * Math.cos(cycle * Math.PI * 2), 1.35);
  const morphPhase = Math.sin(t * 0.14);

  for (let r = 0; r < rows; r += 1) {
    const py = r * cell + cell * 0.5;
    const ny = py / Math.max(height, 1);

    for (let c = 0; c < cols; c += 1) {
      const basePx = c * cell + cell * 0.5;
      const nx = basePx / Math.max(width, 1);

      const leftCrest =
        0.38 -
        Math.sin(nx * 5.2 + morphPhase * 1.1 + t * 0.25) * 0.14 -
        Math.cos(nx * 2.6 - t * 0.18) * 0.06;
      const leftField =
        smoothstep(0.56, 0.05, nx) *
        Math.exp(-Math.pow((ny - (0.64 - leftCrest * 0.55)) / (0.29 + morphPhase * 0.05), 2));

      const rightCrest =
        0.34 -
        Math.sin((1 - nx) * 4.8 - morphPhase * 0.9 + t * 0.22) * 0.15 -
        Math.cos((1 - nx) * 3.1 + t * 0.2) * 0.06;
      const rightField =
        smoothstep(0.44, 0.95, nx) *
        Math.exp(-Math.pow((ny - (0.58 - rightCrest * 0.45)) / (0.31 - morphPhase * 0.04), 2));

      const solidField = Math.max(leftField, rightField);
      const scatterBand = Math.exp(-Math.pow((ny - 0.56 - Math.sin(nx * 4 + t * 0.4) * 0.14) / 0.34, 2));
      const grain = hash2d(c, r);
      const streakWave = 0.5 + 0.5 * Math.sin(nx * 9.5 - t * 1.1 + r * 0.55);
      const scatterField = scatterBand * (0.35 + streakWave * 0.65) * (grain > 0.3 ? 1 : 0.25);

      let density = solidField * (1 - dissolve * 0.78) + scatterField * dissolve * 0.86;

      if (!compact) {
        const dx = (nx - 0.5) / 0.29;
        const dy = (ny - 0.42) / 0.24;
        density *= Math.min(1, Math.max(0.1, (dx * dx + dy * dy - 0.4) / 1.1));
      }

      if (ptr.active && !compact) {
        const dist = Math.hypot(basePx - ptr.x, py - ptr.y);
        if (dist < 175) {
          density += (1 - dist / 175) ** 1.6 * 0.56;
        }
      }

      if (density < 0.08) continue;

      const driftX =
        dissolve *
        (nx < 0.5 ? 1 : -1) *
        (grain - 0.2) *
        (compact ? 16 : 64) *
        Math.sin(t * 0.45 + r * 0.3);
      const px = basePx + driftX;

      const col = samplePalette(stops, nx * 2.4 + ny * 1.6 + t * 0.18 + solidField * 1.2);
      const size = Math.min(cell * 0.72, Math.max(1.2, density * (cell * 0.7)));
      const alpha = Math.min(0.92, 0.14 + density * (isLight ? 0.68 : 0.78));

      mCtx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(2)})`;
      mCtx.fillRect(px - size * 0.5, py - size * 0.5, size, size);
    }
  }

  // Soft internal glassmorphic glow blur pass + crisp foreground micro-tiles
  ctx.save();
  ctx.filter = compact ? "blur(1.6px)" : "blur(2.8px)";
  ctx.globalAlpha = isLight ? 0.48 : 0.58;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = isLight ? 0.8 : 0.86;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  drawVerticalParticles(ctx, width, height, t, isLight, compact);
}
