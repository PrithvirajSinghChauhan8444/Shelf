import {
  drawVerticalParticles,
  hash2d,
  mixRgb,
  type Rgb,
  type SceneFrameState,
} from "./asciiSceneTypes";
import {
  compositeGlassPass,
  getSceneOffscreen,
  GLASS_CREATIVE,
} from "./sceneGlassCompositor";
import {
  DARK_FOREST,
  LIGHT_FOREST,
  STAG,
  TREES,
  clamp01,
  stagHit,
  type ForestPalette,
  type TreeSpec,
} from "./forestDesign";


function paintTile(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tile: number,
  col: Rgb,
  alpha: number,
  grain = 0,
): void {
  const r = Math.max(0, Math.min(255, Math.round(col.r + grain)));
  const g = Math.max(0, Math.min(255, Math.round(col.g + grain)));
  const b = Math.max(0, Math.min(255, Math.round(col.b + grain)));
  ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
  ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
}

function drawPine(
  ctx: CanvasRenderingContext2D,
  spec: TreeSpec,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const H = height * spec.h;
  const cx = spec.nx * width + Math.sin(t * (0.32 + spec.depth * 0.2) + spec.phase) * H * 0.03 * spec.depth;
  const ground = spec.ny * height;
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + H * 0.42 + cell) / cell));
  const minGx = Math.max(0, Math.floor((cx - H * 0.42 - cell) / cell));
  const minGy = Math.max(0, Math.floor((ground - H * 1.05) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((ground + cell) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const u = (ground - py) / H;
    if (u < 0.01 || u > 1.03) continue;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const lx = (px - cx) / H;
      const hash = hash2d(gx, gy);

      if (u < 0.3 && Math.abs(lx) < 0.032 * (1 - u * 0.5)) {
        const trunkCol = mixRgb(pal.trunk, pal.trunkLight, lx < 0 ? 0.7 : 0.22);
        paintTile(ctx, px, py, tile, trunkCol, (0.35 + spec.depth * 0.55) * 0.9, (hash - 0.5) * 6);
        continue;
      }

      const v = (u - 0.17) / 0.83;
      if (v < 0 || v > 1) continue;
      const tiers = 5;
      const tp = v * tiers;
      const tier = Math.min(tiers - 1, Math.floor(tp));
      const f = tp - tier;
      const tierMax = 0.37 * (1 - tier / (tiers + 0.55)) * (1.03 - u * 0.12);
      const branchW = tierMax * (1 - f * 0.94);
      const jag = Math.sin(f * 12 + tier * 2.2 + spec.phase) * 0.011;
      if (Math.abs(lx) > branchW + jag) continue;

      const sideLight = lx < 0 ? 1 : 0;
      let col = mixRgb(pal.pineDeep, pal.pineMid, 0.2 + (1 - u) * 0.38 + sideLight * 0.24);
      if (f > 0.5) col = mixRgb(col, pal.pineLight, (f - 0.5) * 0.52);
      if (sideLight && Math.abs(lx) > branchW * 0.76) col = mixRgb(col, pal.pineRim, 0.34);
      if (f > 0.86) col = mixRgb(col, pal.pineMid, 0.28);
      const alpha = (0.42 + spec.depth * 0.52) * (isLight ? 0.86 : 0.94);
      paintTile(ctx, px, py, tile, col, alpha, (hash - 0.5) * 9 * spec.depth);
    }
  }
}

function drawBirch(
  ctx: CanvasRenderingContext2D,
  spec: TreeSpec,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const H = height * spec.h;
  const ground = spec.ny * height;
  const sway = Math.sin(t * 0.4 + spec.phase) * H * 0.022 * spec.depth;
  const cx = spec.nx * width + sway;
  const minGx = Math.max(0, Math.floor((cx - H * 0.3 - cell) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + H * 0.3 + cell) / cell));
  const minGy = Math.max(0, Math.floor((ground - H * 1.06) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((ground + cell) / cell));
  const clusters: Array<[number, number, number]> = [
    [-0.13, 0.72, 0.15],
    [0.1, 0.79, 0.17],
    [-0.02, 0.9, 0.14],
    [-0.2, 0.62, 0.12],
    [0.18, 0.67, 0.13],
    [0.02, 0.71, 0.14],
  ];

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const u = (ground - py) / H;
    if (u < 0 || u > 1.04) continue;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const rawX = (px - cx) / H;
      const swayBend = Math.sin(u * 4.5 + spec.phase) * 0.014 * u;
      const lx = rawX - swayBend;
      const hash = hash2d(gx, gy);

      let painted = false;
      for (let ci = 0; ci < clusters.length; ci += 1) {
        const [dx, dy, rad] = clusters[ci];
        const ex = (lx - dx) / rad;
        const ey = (u - dy) / (rad * 0.74);
        const d = ex * ex + ey * ey;
        if (d > 1) continue;
        const tone = clamp01(0.52 - dx * 0.9 + (1 - u) * 0.25 + (hash - 0.5) * 0.2);
        let col = mixRgb(pal.canopyDeep, pal.canopyLight, tone);
        if (d > 0.78) col = mixRgb(col, pal.canopyDeep, 0.45);
        const alpha = (0.36 + spec.depth * 0.56) * (isLight ? 0.86 : 0.94);
        paintTile(ctx, px, py, tile, col, alpha, (hash - 0.5) * 9);
        painted = true;
        break;
      }
      if (painted) continue;

      if (u < 0.88 && Math.abs(lx) < 0.046 * (1 - u * 0.4)) {
        let col = mixRgb(pal.birch, pal.birchShade, lx > 0.012 ? 0.55 : 0.08);
        const markBand = Math.abs(Math.sin(u * 31 + spec.phase * 2.2)) > 0.9;
        if (markBand && Math.abs(lx) < 0.036) col = mixRgb(col, pal.birchMark, 0.78);
        if (u < 0.08) col = mixRgb(col, pal.birchShade, 0.55);
        const alpha = (0.5 + spec.depth * 0.45) * (isLight ? 0.84 : 0.92);
        paintTile(ctx, px, py, tile, col, alpha, (hash - 0.5) * 4);
      }
    }
  }
}

function drawMist(
  ctx: CanvasRenderingContext2D,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const bands = [
    { cx: 0.28, cy: 0.64, rx: 0.34, ry: 0.075, phase: 0.4 },
    { cx: 0.7, cy: 0.58, rx: 0.3, ry: 0.06, phase: 2.1 },
    { cx: 0.48, cy: 0.71, rx: 0.36, ry: 0.065, phase: 3.7 },
  ];
  for (const band of bands) {
    const driftX = Math.sin(t * 0.09 + band.phase) * width * 0.035;
    const cx = band.cx * width + driftX;
    const cy = band.cy * height + Math.sin(t * 0.12 + band.phase) * height * 0.012;
    const rx = band.rx * width;
    const ry = band.ry * height;
    const minGx = Math.max(0, Math.floor((cx - rx) / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + rx) / cell));
    const minGy = Math.max(0, Math.floor((cy - ry) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((cy + ry) / cell));
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        if (hash2d(gx, gy) > 0.72) continue;
        const alpha = (1 - d) ** 1.4 * (isLight ? 0.16 : 0.14);
        if (alpha < 0.015) continue;
        const col = mixRgb(pal.mist, { r: 255, g: 255, b: 255 }, 0.22);
        paintTile(ctx, px, py, tile, col, alpha);
      }
    }
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  isLight: boolean,
): void {
  const minGy = Math.max(0, Math.floor((height * 0.72) / cell));
  const maxGy = Math.ceil(height / cell);
  const maxGx = Math.ceil(width / cell);
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const ny = py / height;
    for (let gx = 0; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const nx = px / width;
      const top = 0.84 + Math.sin(nx * 8.5 + 0.4) * 0.02 + Math.sin(nx * 21 + 1.3) * 0.007;
      if (ny < top) continue;
      const d = clamp01((ny - top) / Math.max(1 - top, 0.001));
      let col = mixRgb(pal.groundFar, pal.groundNear, d * 0.9);
      const grain = hash2d(gx, gy);
      if (grain > 0.68) col = mixRgb(col, pal.grass, 0.3);
      const alpha = (isLight ? 0.48 : 0.74) * (0.58 + d * 0.42);
      paintTile(ctx, px, py, tile, col, alpha, (grain - 0.5) * 5);
    }
  }
}

function drawStag(
  ctx: CanvasRenderingContext2D,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const size = height * STAG.size * (compact ? 0.9 : 1);
  const sx = STAG.nx * width;
  const sy = STAG.ny * height + Math.sin(t * 0.85) * 1.4;
  const minGx = Math.max(0, Math.floor((sx - size * 0.74) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((sx + size * 0.44) / cell));
  const minGy = Math.max(0, Math.floor((sy - size * 1.1) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((sy + cell) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const u = (sy - py) / size;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const x = (px - sx) / size;
      const hit = stagHit(x, u);
      if (!hit) continue;
      const grain = (hash2d(gx, gy) - 0.5) * 6;
      let col = hit.col === "antler" ? pal.antler : mixRgb(pal.stagDark, pal.stag, hit.shade);
      if (hit.col === "body" && u > 0.52) col = mixRgb(col, pal.stagLight, clamp01((u - 0.52) * 1.8) * 0.55);
      if (hit.col === "body" && Math.hypot(x + 0.53, u - 0.79) < 0.022) {
        col = { r: 18, g: 16, b: 16 };
      }
      paintTile(ctx, px, py, tile, col, isLight ? 0.9 : 0.95, grain);
    }
  }
}

function drawGrassTufts(
  ctx: CanvasRenderingContext2D,
  pal: ForestPalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const blades = 16;
  for (let i = 0; i < blades; i += 1) {
    const edge = i % 2 === 0 ? hash2d(i, 2.4) * 0.3 : 0.7 + hash2d(i, 2.4) * 0.3;
    const bx = edge * width;
    const bladeH = height * (0.07 + hash2d(i, 6.1) * 0.09);
    const sway = Math.sin(t * (0.6 + hash2d(i, 3.3) * 0.5) + i * 1.7) * 10;
    const bend = (hash2d(i, 8.8) - 0.5) * 34;
    for (let s = 0; s < 8; s += 1) {
      const k = s / 7;
      const px = bx + sway * k * k + bend * k * k;
      const py = height * 0.92 - bladeH * k;
      const gx = Math.floor(px / cell);
      const gy = Math.floor(py / cell);
      const col = mixRgb(pal.grass, pal.pineLight, k * 0.55);
      const width = k > 0.6 ? 1 : cell * 1.1;
      ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(isLight ? 0.72 : 0.86).toFixed(2)})`;
      ctx.fillRect(gx * cell + cell * 0.5 - width * 0.5, gy * cell + cell * 0.5 - tile * 0.5, width, tile);
    }
  }
}

/**
 * Misty woodland mosaic: layered fir and birch trees, drifting mist bands,
 * a quiet stag, foreground grass and warm fireflies.
 */
export function renderForestScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact } = state;
  const pal = isLight ? LIGHT_FOREST : DARK_FOREST;
  const cell = compact ? 4.4 : 5.4;
  const tile = compact ? 3.5 : 4.5;
  const off = getSceneOffscreen(ctx, width, height);
  const fCtx = off.ctx;
  const trees = compact ? TREES.filter((_, idx) => idx % 2 === 0) : TREES;

  drawGround(fCtx, pal, width, height, cell, tile, isLight);
  for (const tree of trees) {
    if (tree.depth >= 0.5) continue;
    if (tree.kind === "pine") drawPine(fCtx, tree, pal, width, height, cell, tile, t, isLight);
    else drawBirch(fCtx, tree, pal, width, height, cell, tile, t, isLight);
  }
  if (!compact) drawMist(fCtx, pal, width, height, cell, tile, t, isLight);
  for (const tree of trees) {
    if (tree.depth < 0.5) continue;
    if (tree.kind === "pine") drawPine(fCtx, tree, pal, width, height, cell, tile, t, isLight);
    else drawBirch(fCtx, tree, pal, width, height, cell, tile, t, isLight);
  }
  drawStag(fCtx, pal, width, height, cell, tile, t, isLight, compact);

  compositeGlassPass(ctx, off.canvas, width, height, isLight, compact, GLASS_CREATIVE);

  drawVerticalParticles(
    ctx,
    width,
    height,
    t,
    isLight,
    compact,
    isLight ? { r: 44, g: 108, b: 80 } : { r: 156, g: 208, b: 180 },
  );

  drawGrassTufts(ctx, pal, width, height, cell, tile, t, isLight);

  const fireflies = compact ? 12 : 28;
  for (let i = 0; i < fireflies; i += 1) {
    const depth = 0.3 + hash2d(i, 4.1) * 0.7;
    const x =
      hash2d(i, 1.7) * width +
      Math.sin(t * (0.28 + depth * 0.32) + i * 1.9) * (24 + depth * 32) +
      Math.cos(t * 0.17 + i) * 12;
    const y =
      (0.28 + hash2d(i, 5.3) * 0.56) * height +
      Math.cos(t * (0.24 + depth * 0.26) + i * 1.4) * (18 + depth * 20);
    const flicker = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (1.1 + depth * 1.4) + i * 2.3));
    const col = pal.firefly;
    const halo = 4 + depth * 3;
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(flicker * depth * (isLight ? 0.14 : 0.22)).toFixed(2)})`;
    ctx.fillRect(x - halo * 0.5, y - halo * 0.5, halo, halo);
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(flicker * depth * (isLight ? 0.72 : 0.9)).toFixed(2)})`;
    ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
  }
}
