import {
  drawVerticalParticles,
  hash2d,
  mixRgb,
  type Rgb,
  type SceneFrameState,
} from "./asciiSceneTypes";

interface FlowerPalette {
  deep: Rgb;
  mid: Rgb;
  bright: Rgb;
  edge: Rgb;
  core: Rgb;
  coreTip: Rgb;
}

const FLOWER_PALETTES: Record<"blue" | "violet" | "sakura" | "gold" | "ivory", { dark: FlowerPalette; light: FlowerPalette }> = {
  blue: {
    dark: {
      deep: { r: 26, g: 62, b: 184 },
      mid: { r: 68, g: 138, b: 252 },
      bright: { r: 152, g: 202, b: 255 },
      edge: { r: 226, g: 242, b: 255 },
      core: { r: 248, g: 198, b: 78 },
      coreTip: { r: 255, g: 238, b: 182 },
    },
    light: {
      deep: { r: 22, g: 52, b: 162 },
      mid: { r: 44, g: 98, b: 228 },
      bright: { r: 108, g: 156, b: 248 },
      edge: { r: 184, g: 212, b: 255 },
      core: { r: 204, g: 132, b: 18 },
      coreTip: { r: 238, g: 188, b: 72 },
    },
  },
  violet: {
    dark: {
      deep: { r: 72, g: 42, b: 178 },
      mid: { r: 146, g: 96, b: 252 },
      bright: { r: 204, g: 168, b: 255 },
      edge: { r: 240, g: 226, b: 255 },
      core: { r: 250, g: 208, b: 104 },
      coreTip: { r: 255, g: 242, b: 196 },
    },
    light: {
      deep: { r: 62, g: 32, b: 158 },
      mid: { r: 112, g: 64, b: 216 },
      bright: { r: 162, g: 126, b: 242 },
      edge: { r: 214, g: 194, b: 255 },
      core: { r: 202, g: 136, b: 24 },
      coreTip: { r: 238, g: 192, b: 84 },
    },
  },
  sakura: {
    dark: {
      deep: { r: 168, g: 48, b: 96 },
      mid: { r: 236, g: 106, b: 154 },
      bright: { r: 252, g: 178, b: 206 },
      edge: { r: 255, g: 232, b: 242 },
      core: { r: 246, g: 188, b: 72 },
      coreTip: { r: 255, g: 236, b: 184 },
    },
    light: {
      deep: { r: 148, g: 34, b: 82 },
      mid: { r: 212, g: 72, b: 126 },
      bright: { r: 242, g: 138, b: 178 },
      edge: { r: 252, g: 202, b: 222 },
      core: { r: 198, g: 124, b: 22 },
      coreTip: { r: 236, g: 184, b: 82 },
    },
  },
  gold: {
    dark: {
      deep: { r: 178, g: 92, b: 18 },
      mid: { r: 238, g: 168, b: 44 },
      bright: { r: 252, g: 216, b: 108 },
      edge: { r: 255, g: 244, b: 196 },
      core: { r: 168, g: 68, b: 22 },
      coreTip: { r: 242, g: 148, b: 64 },
    },
    light: {
      deep: { r: 152, g: 74, b: 12 },
      mid: { r: 208, g: 134, b: 22 },
      bright: { r: 238, g: 186, b: 72 },
      edge: { r: 250, g: 222, b: 148 },
      core: { r: 132, g: 48, b: 16 },
      coreTip: { r: 196, g: 104, b: 36 },
    },
  },
  ivory: {
    dark: {
      deep: { r: 132, g: 142, b: 162 },
      mid: { r: 208, g: 214, b: 224 },
      bright: { r: 238, g: 240, b: 246 },
      edge: { r: 255, g: 255, b: 255 },
      core: { r: 240, g: 194, b: 84 },
      coreTip: { r: 255, g: 238, b: 186 },
    },
    light: {
      deep: { r: 92, g: 104, b: 124 },
      mid: { r: 148, g: 158, b: 176 },
      bright: { r: 208, g: 214, b: 226 },
      edge: { r: 242, g: 244, b: 250 },
      core: { r: 198, g: 132, b: 24 },
      coreTip: { r: 238, g: 194, b: 92 },
    },
  },
};

const STEM_DARK: Rgb = { r: 28, g: 76, b: 56 };
const STEM_MID: Rgb = { r: 58, g: 128, b: 92 };
const LEAF_VEIN: Rgb = { r: 112, g: 184, b: 140 };
const PETAL_GLYPHS = ".:oCczZ*%@#";
const STEM_GLYPHS = ".:iIlZ|";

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

function paintCell(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tile: number,
  col: Rgb,
  alpha: number,
  glyphSet: string,
  density: number,
  showGlyph: boolean,
): void {
  ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(2)})`;
  ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
  if (!showGlyph || alpha < 0.28) return;
  const idx = Math.min(glyphSet.length - 1, Math.max(0, Math.floor(density * (glyphSet.length - 1))));
  const luma = col.r * 0.299 + col.g * 0.587 + col.b * 0.114;
  ctx.fillStyle =
    luma > 158
      ? `rgba(18, 28, 56, ${Math.min(0.62, alpha * 0.68).toFixed(2)})`
      : `rgba(255, 255, 255, ${Math.min(0.72, alpha * 0.76).toFixed(2)})`;
  ctx.fillText(glyphSet[idx], px, py + 0.25);
}

function drawSculptedLeaf(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  angle: number,
  length: number,
  maxWidth: number,
  cell: number,
  tile: number,
  isLight: boolean,
  showGlyph: boolean,
  drawn: Set<string>,
): void {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const steps = Math.max(12, Math.ceil(length / (cell * 0.68)));

  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const droop = u * u * maxWidth * 0.75;
    const serrate = 1 + Math.sin(u * 18) * 0.08 * Math.sin(u * Math.PI);
    const halfW = maxWidth * Math.sin(Math.pow(u, 0.72) * Math.PI) * serrate;
    const wSteps = Math.ceil(halfW / (cell * 0.7));

    for (let j = -wSteps; j <= wSteps; j += 1) {
      const lat = j * cell * 0.7;
      if (Math.abs(lat) > halfW + cell * 0.3) continue;
      const lx = u * length;
      const ly = droop + lat;
      const gx = Math.round((originX + lx * cosA - ly * sinA) / cell);
      const gy = Math.round((originY + lx * sinA + ly * cosA) / cell);
      const key = `${gx},${gy}`;
      if (drawn.has(key)) continue;
      drawn.add(key);

      const latNorm = Math.abs(lat) / Math.max(halfW, 1);
      const isMidrib = Math.abs(lat) < cell * 0.55;
      const sideVein = Math.abs(Math.sin((u * 12 - latNorm * 2.2) * Math.PI)) > 0.92;
      let col = mixRgb(STEM_MID, STEM_DARK, latNorm * 0.72 + (1 - u) * 0.18);
      if (isMidrib) col = mixRgb(STEM_MID, LEAF_VEIN, 0.78);
      else if (sideVein) col = mixRgb(col, LEAF_VEIN, 0.34);

      const alpha = (isLight ? 0.84 : 0.9) * (0.68 + (1 - latNorm) * 0.32);
      paintCell(ctx, gx * cell + cell * 0.5, gy * cell + cell * 0.5, tile, col, alpha, STEM_GLYPHS, isMidrib ? 0.8 : 1 - latNorm * 0.6, showGlyph);
    }
  }
}

function drawLayeredFlower(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  R: number,
  squashY: number,
  petalCount: number,
  pal: FlowerPalette,
  cell: number,
  tile: number,
  t: number,
  phase: number,
  isLight: boolean,
  showGlyph: boolean,
): void {
  const spanX = Math.ceil((R * 1.18) / cell);
  const spanY = Math.ceil((R * 1.18 * squashY + R * 0.16) / cell);
  const gcx = Math.round(hx / cell);
  const gcy = Math.round(hy / cell);
  const breathe = 0.96 + 0.04 * Math.sin(t * 0.72 + phase);

  const whorls = [
    { count: petalCount, rMin: 0.4, rMax: 1.0, rot: t * 0.035 + phase, bright: 0.22 },
    { count: Math.max(5, petalCount - 1), rMin: 0.25, rMax: 0.74, rot: -t * 0.03 + phase + 0.58, bright: 0.52 },
    { count: 5, rMin: 0.12, rMax: 0.48, rot: t * 0.045 + phase + 1.18, bright: 0.8 },
  ];

  for (let gy = gcy - spanY; gy <= gcy + spanY; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = gcx - spanX; gx <= gcx + spanX; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = px - hx;
      const dy = (py - hy) / squashY;
      const dist = Math.hypot(dx, dy);
      if (dist > R * 1.14 * breathe) continue;

      const angle = Math.atan2(dy, dx);
      const rNorm = dist / (R * breathe);

      if (rNorm < 0.18) {
        const spark = hash2d(gx * 3, gy * 3);
        const col = spark > 0.62 ? pal.coreTip : mixRgb(pal.core, pal.deep, rNorm * 2.1);
        paintCell(ctx, px, py, tile, col, isLight ? 0.9 : 0.96, ".*oO@", 0.55 + spark * 0.45, showGlyph);
        continue;
      }

      let chosen: { col: Rgb; alpha: number; density: number } | null = null;
      for (let w = whorls.length - 1; w >= 0; w -= 1) {
        const wh = whorls[w];
        const aRel = angle - wh.rot;
        const lobe = 0.5 + 0.5 * Math.cos(aRel * wh.count);
        const cup = Math.pow(lobe, 0.56) * (1 - 0.08 * Math.pow(Math.sin(aRel * wh.count), 2));
        const edge = wh.rMin + (wh.rMax - wh.rMin) * (0.48 + 0.52 * cup);
        if (rNorm <= edge && rNorm >= wh.rMin * 0.52) {
          const localU = (rNorm - wh.rMin * 0.52) / Math.max(edge - wh.rMin * 0.52, 0.05);
          const crease = Math.abs(Math.sin(aRel * wh.count * 0.5));
          const lit = Math.min(1, localU * 0.72 + crease * 0.22 + wh.bright * 0.28);
          let col = mixRgb(pal.deep, pal.mid, Math.min(1, lit * 1.15));
          if (localU > 0.66) col = mixRgb(col, pal.bright, (localU - 0.66) / 0.34);
          if (localU > 0.89) col = mixRgb(col, pal.edge, (localU - 0.89) / 0.11);

          const sun = Math.max(0, -Math.sin(angle) * 0.5 - Math.cos(angle) * 0.5 + 0.5);
          const alpha = Math.min(0.95, (isLight ? 0.8 : 0.88) * (0.72 + sun * 0.28));
          chosen = { col, alpha, density: Math.max(0.18, Math.min(0.98, 0.3 + lit * 0.65 + (hash2d(gx, gy) - 0.5) * 0.14)) };
          break;
        }
      }
      if (!chosen) continue;
      paintCell(ctx, px, py, tile, chosen.col, chosen.alpha, PETAL_GLYPHS, chosen.density, showGlyph);
    }
  }
}

function drawCurvedStem(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  cx1: number,
  cy1: number,
  hx: number,
  hy: number,
  cell: number,
  tile: number,
  scale: number,
  isLight: boolean,
  showGlyph: boolean,
  drawn: Set<string>,
  leaves: Array<{ at: number; angle: number; len: number; w: number }>,
): void {
  const steps = Math.max(40, Math.floor(Math.hypot(hx - bx, hy - by) / (cell * 0.52)));
  for (let s = 0; s <= steps; s += 1) {
    const u = s / steps;
    const omt = 1 - u;
    const sx = omt * omt * bx + 2 * omt * u * cx1 + u * u * hx;
    const sy = omt * omt * by + 2 * omt * u * cy1 + u * u * hy;
    const gx = Math.round(sx / cell);
    const gy = Math.round(sy / cell);
    const thick = u < 0.3 ? 1 : 0;

    for (let o = -thick; o <= thick; o += 1) {
      const key = `${gx + o},${gy}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      const col = o === 0 ? mixRgb(STEM_MID, LEAF_VEIN, 0.32) : STEM_DARK;
      paintCell(ctx, (gx + o) * cell + cell * 0.5, gy * cell + cell * 0.5, tile, col, isLight ? 0.84 : 0.88, STEM_GLYPHS, 0.45 + u * 0.35, showGlyph);
    }

    for (const lf of leaves) {
      if (s === Math.floor(steps * lf.at)) {
        drawSculptedLeaf(ctx, sx, sy, lf.angle, lf.len * scale, lf.w * scale, cell, tile, isLight, showGlyph, drawn);
      }
    }
  }
}

/**
 * High-resolution multi-species botanical mosaic garden with internal glassmorphic
 * soft-blur bloom pass: Sapphire Blue Rose, Violet Iris, Sakura Pink Peony,
 * Amber-Gold Marigold, and Ivory Camellia + veined leaves & drifting petals.
 */
export function renderBotanicalScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact } = state;
  const cell = compact ? 3.8 : 4.5;
  const tile = compact ? 3.2 : 3.8;
  const scale = compact ? 0.33 : Math.min(1.06, Math.max(0.74, width / 1440));
  const showGlyph = !compact;
  const off = getOffscreen(ctx, width, height);
  const bCtx = off.ctx;

  if (showGlyph) {
    bCtx.font = '600 3.7px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    bCtx.textAlign = "center";
    bCtx.textBaseline = "middle";
  }

  const palBlue = isLight ? FLOWER_PALETTES.blue.light : FLOWER_PALETTES.blue.dark;
  const palViolet = isLight ? FLOWER_PALETTES.violet.light : FLOWER_PALETTES.violet.dark;
  const palSakura = isLight ? FLOWER_PALETTES.sakura.light : FLOWER_PALETTES.sakura.dark;
  const palGold = isLight ? FLOWER_PALETTES.gold.light : FLOWER_PALETTES.gold.dark;
  const palIvory = isLight ? FLOWER_PALETTES.ivory.light : FLOWER_PALETTES.ivory.dark;

  const drawn = new Set<string>();
  const sway = Math.sin(t * 0.5) * (compact ? 5 : 15);

  // 1. Left Hero Sapphire Blue Rose
  const bx1 = compact ? width * 0.36 : width * 0.14;
  const hx1 = (compact ? width * 0.42 : width * 0.19) + sway;
  const hy1 = (compact ? height * 0.32 : height * 0.25) + Math.cos(t * 0.42) * 5;
  drawCurvedStem(bCtx, bx1, height + 10, bx1 - 28 * scale, height * 0.58, hx1, hy1, cell, tile, scale, isLight, showGlyph, drawn, [
    { at: 0.24, angle: -0.58, len: 112, w: 25 },
    { at: 0.44, angle: Math.PI + 0.52, len: 92, w: 21 },
    { at: 0.64, angle: -0.78, len: 74, w: 17 },
  ]);

  if (!compact) {
    // 2. Left companion Violet Iris branch
    const hx2 = width * 0.105 + sway * 0.8;
    const hy2 = height * 0.54;
    drawCurvedStem(bCtx, width * 0.12, height + 10, width * 0.08, height * 0.78, hx2, hy2, cell, tile, scale, isLight, showGlyph, drawn, [
      { at: 0.38, angle: -0.72, len: 76, w: 18 },
    ]);

    // 3. Lower-left Ivory Camellia
    const hx3 = width * 0.235 + sway * 0.55;
    const hy3 = height * 0.79;
    drawCurvedStem(bCtx, width * 0.21, height + 10, width * 0.22, height * 0.9, hx3, hy3, cell, tile, scale, isLight, showGlyph, drawn, []);

    // 4. Right Tall Sakura Pink Peony
    const hx4 = width * 0.84 - sway * 0.85;
    const hy4 = height * 0.28 + Math.sin(t * 0.38) * 5;
    drawCurvedStem(bCtx, width * 0.89, height + 10, width * 0.92, height * 0.6, hx4, hy4, cell, tile, scale, isLight, showGlyph, drawn, [
      { at: 0.28, angle: Math.PI + 0.55, len: 108, w: 24 },
      { at: 0.52, angle: -0.5, len: 82, w: 19 },
    ]);

    // 5. Lower-right Amber-Gold Marigold
    const hx5 = width * 0.79 - sway * 0.5;
    const hy5 = height * 0.73;
    drawCurvedStem(bCtx, width * 0.84, height + 10, width * 0.81, height * 0.86, hx5, hy5, cell, tile, scale, isLight, showGlyph, drawn, [
      { at: 0.35, angle: Math.PI + 0.7, len: 72, w: 16 },
    ]);

    drawLayeredFlower(bCtx, hx2, hy2, 54 * scale, 0.82, 6, palViolet, cell, tile, t, 1.4, isLight, showGlyph);
    drawLayeredFlower(bCtx, hx3, hy3, 44 * scale, 0.86, 6, palIvory, cell, tile, t, 2.6, isLight, showGlyph);
    drawLayeredFlower(bCtx, hx4, hy4, 88 * scale, 0.84, 7, palSakura, cell, tile, t, 3.8, isLight, showGlyph);
    drawLayeredFlower(bCtx, hx5, hy5, 62 * scale, 0.88, 8, palGold, cell, tile, t, 4.9, isLight, showGlyph);
  } else {
    // Compact preview shows Blue Rose + Sakura companion
    const hxR = width * 0.7 - sway * 0.6;
    const hyR = height * 0.52;
    drawCurvedStem(bCtx, width * 0.74, height + 6, width * 0.78, height * 0.76, hxR, hyR, cell, tile, scale, isLight, showGlyph, drawn, []);
    drawLayeredFlower(bCtx, hxR, hyR, 68 * scale, 0.85, 7, palSakura, cell, tile, t, 2.4, isLight, showGlyph);
  }

  drawLayeredFlower(bCtx, hx1, hy1, 102 * scale, 0.86, 6, palBlue, cell, tile, t, 0.2, isLight, showGlyph);

  // Soft internal glassmorphic bloom blur pass beneath crisp foreground tiles
  ctx.save();
  ctx.filter = compact ? "blur(1.8px)" : "blur(3.2px)";
  ctx.globalAlpha = isLight ? 0.52 : 0.62;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = isLight ? 0.84 : 0.88;
  ctx.drawImage(off.canvas, 0, 0, width, height);
  ctx.restore();

  // Subtle vertical rising pollen particles + multi-colored drifting petals
  drawVerticalParticles(ctx, width, height, t, isLight, compact, palBlue.mid);

  const driftPalette = [palBlue.bright, palSakura.bright, palGold.bright, palViolet.bright, palIvory.bright];
  const petalCount = compact ? 5 : 18;
  for (let p = 0; p < petalCount; p += 1) {
    const startX = hash2d(p, 5.1) * width;
    const fall = ((hash2d(p, 9.3) + t * (0.02 + hash2d(p, 1.4) * 0.018)) % 1) * (height + 40) - 20;
    const drift = Math.sin(t * 0.8 + p * 2.2) * 34;
    const col = driftPalette[p % driftPalette.length];
    ctx.save();
    ctx.translate(startX + drift, fall);
    ctx.rotate(t * 0.68 + p * 1.4);
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(isLight ? 0.55 : 0.68).toFixed(2)})`;
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
}
