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
  GLASS_SILK,
} from "./sceneGlassCompositor";
import {
  DARK_LANDSCAPE,
  FAR_PEAKS,
  HORIZON_NY,
  LIGHT_LANDSCAPE,
  MAIN_PEAKS,
  SHORE_PINES,
  clamp01,
  peakColor,
  sampleReflection,
  type LandscapePalette,
  type PeakSpec,
} from "./landscapeDesign";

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

function drawPeaks(
  ctx: CanvasRenderingContext2D,
  peaks: PeakSpec[],
  pal: LandscapePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  isFar: boolean,
): void {
  const horizonY = height * HORIZON_NY;
  for (const peak of peaks) {
    const minGx = Math.max(0, Math.floor((peak.nx - peak.halfW) * width / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((peak.nx + peak.halfW) * width / cell));
    const minGy = Math.max(0, Math.floor((peak.apexNy * height) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil(horizonY / cell));
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      const ny = py / height;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const nx = px / width;
        const sample = peakColor(peak, nx, ny, pal, isFar);
        if (!sample) continue;
        paintTile(ctx, px, py, tile, sample.col, sample.alpha);
      }
    }
  }
}

function drawShoreAndPines(
  ctx: CanvasRenderingContext2D,
  pal: LandscapePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
): void {
  const horizonY = height * HORIZON_NY;
  const minGy = Math.floor((horizonY - height * 0.09) / cell);
  const maxGy = Math.ceil((horizonY + height * 0.012) / cell);
  const maxGx = Math.ceil(width / cell);
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = 0; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const nx = px / width;
      const edge = horizonY - height * (0.018 + 0.012 * Math.sin(nx * 19 + 0.8));
      if (py < edge) continue;
      const col = mixRgb(pal.shore, pal.pine, clamp01((py - edge) / (height * 0.02)));
      paintTile(ctx, px, py, tile, col, 0.82);
    }
  }

  for (let i = 0; i < SHORE_PINES.length; i += 1) {
    const nx = SHORE_PINES[i];
    const h = height * (0.045 + hash2d(i, 3.7) * 0.06);
    const cx = nx * width;
    const ground = horizonY + 1;
    const sway = Math.sin(t * 0.4 + i * 1.3) * h * 0.025;
    const minX = Math.max(0, Math.floor((cx - h * 0.28) / cell));
    const maxX = Math.min(Math.ceil(width / cell), Math.ceil((cx + h * 0.28) / cell));
    const minY = Math.max(0, Math.floor((ground - h) / cell));
    const maxY = Math.ceil(ground / cell);
    for (let gy = minY; gy <= maxY; gy += 1) {
      const py = gy * cell + cell * 0.5;
      const u = (ground - py) / h;
      if (u < 0 || u > 1) continue;
      for (let gx = minX; gx <= maxX; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const lx = (px - cx - sway * u * u) / h;
        if (Math.abs(lx) < 0.026 * (1 - u * 0.5)) {
          paintTile(ctx, px, py, tile, pal.boatDark, 0.85);
          continue;
        }
        const tiers = 4;
        const tp = ((u - 0.06) / 0.94) * tiers;
        if (tp < 0 || tp > tiers) continue;
        const tier = Math.min(tiers - 1, Math.floor(tp));
        const f = tp - tier;
        const maxW = 0.25 * (1 - tier / (tiers + 0.4));
        if (Math.abs(lx) > maxW * (1 - f * 0.94)) continue;
        const col = mixRgb(pal.pine, pal.pineRim, lx < 0 ? 0.2 + f * 0.32 : 0.05);
        paintTile(ctx, px, py, tile, col, 0.9);
      }
    }
  }
}

function drawLake(
  ctx: CanvasRenderingContext2D,
  pal: LandscapePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const horizonY = height * HORIZON_NY;
  const minGy = Math.max(0, Math.floor(horizonY / cell));
  const maxGy = Math.ceil(height / cell);
  const maxGx = Math.ceil(width / cell);
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const ny = py / height;
    if (py < horizonY) continue;
    const depth = clamp01((ny - HORIZON_NY) / (1 - HORIZON_NY));
    for (let gx = 0; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const nx = px / width;
      const shimmer = Math.sin(t * 0.55 + ny * 70 + nx * 7) * 0.0025;
      const mirroredNy = 2 * HORIZON_NY - ny + shimmer;
      const reflection = mirroredNy > 0 ? sampleReflection(nx + shimmer, mirroredNy, pal) : null;
      let col = mixRgb(pal.lakeMid, pal.lakeDeep, clamp01(depth * 1.1));
      if (reflection) {
        const reflectMix = (1 - depth * 0.35) * 0.55;
        col = mixRgb(col, mixRgb(reflection.col, pal.lakeMid, 0.35), reflectMix * reflection.alpha);
      }
      const glintSeed = hash2d(gx, gy);
      const glintWave = Math.sin(t * 1.2 + ny * 120 + nx * 15);
      if (glintSeed > 0.88 && glintWave > 0.45 && depth > 0.1) {
        col = mixRgb(col, pal.lakeGlint, 0.42 + glintWave * 0.2);
      }
      const alpha = (isLight ? 0.48 : 0.66) * (0.58 + depth * 0.4);
      paintTile(ctx, px, py, tile, col, alpha, (glintSeed - 0.5) * 6);
    }
  }
  // Thin bright horizon seam
  const seamY = Math.round(horizonY / cell) * cell + cell * 0.5;
  for (let gx = 0; gx <= maxGx; gx += 1) {
    const px = gx * cell + cell * 0.5;
    const alpha = 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(gx * 1.7 + t * 0.6));
    ctx.fillStyle = `rgba(${pal.lakeGlint.r},${pal.lakeGlint.g},${pal.lakeGlint.b},${alpha.toFixed(2)})`;
    ctx.fillRect(px - tile * 0.5, seamY - 1, tile, 2);
  }
}

function drawMist(
  ctx: CanvasRenderingContext2D,
  pal: LandscapePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const bands = [
    { cx: 0.32, cy: 0.44, rx: 0.24, ry: 0.028, phase: 0.5 },
    { cx: 0.68, cy: 0.38, rx: 0.22, ry: 0.025, phase: 2.3 },
    { cx: 0.52, cy: 0.54, rx: 0.28, ry: 0.03, phase: 4.1 },
  ];
  for (const band of bands) {
    const cx = (band.cx + Math.sin(t * 0.08 + band.phase) * 0.05) * width;
    const cy = band.cy * height + Math.sin(t * 0.14 + band.phase) * height * 0.012;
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
        if (d > 1 || hash2d(gx, gy) > 0.74) continue;
        const alpha = (1 - d) ** 1.5 * (isLight ? 0.17 : 0.14);
        if (alpha < 0.015) continue;
        paintTile(ctx, px, py, tile, mixRgb(pal.mist, { r: 255, g: 255, b: 255 }, 0.25), alpha);
      }
    }
  }
}

function drawBoat(
  ctx: CanvasRenderingContext2D,
  pal: LandscapePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const L = height * (compact ? 0.085 : 0.115);
  const cx = width * 0.65;
  const waterY = height * (HORIZON_NY + 0.155) + Math.sin(t * 0.9) * 2.2;
  const tilt = Math.sin(t * 0.68) * 0.045;
  const cosR = Math.cos(tilt);
  const sinR = Math.sin(tilt);
  const minGx = Math.max(0, Math.floor((cx - L * 1.08) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + L * 1.08) / cell));
  const minGy = Math.max(0, Math.floor((waterY - L * 0.6) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((waterY + L * 0.34) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = px - cx;
      const dy = py - waterY;
      const lx = (dx * cosR + dy * sinR) / L;
      const ly = (-dx * sinR + dy * cosR) / L;

      // Soft reflection under the hull
      if (lx > -0.92 && lx < 0.92 && ly > 0.08 && ly < 0.3 + (1 - lx * lx) * 0.08) {
        if (hash2d(gx, gy) > 0.22) {
          paintTile(ctx, px, py, tile, pal.boatDark, isLight ? 0.22 : 0.32);
        }
        continue;
      }

      const topEdge = -0.07 + 0.06 * lx * lx;
      const bottomEdge = 0.19 * (1 - lx * lx * 0.82);
      const inHull = Math.abs(lx) < 1 && ly > topEdge && ly < bottomEdge;
      if (inHull) {
        const rim = ly < topEdge + 0.055;
        const plank = Math.sin(ly * 52 + lx * 2) > 0.4;
        let col = mixRgb(pal.boatDark, pal.boat, clamp01((ly - topEdge) / 0.24));
        if (rim) col = mixRgb(col, pal.lantern, 0.22);
        if (plank) col = mixRgb(col, pal.boatDark, 0.3);
        paintTile(ctx, px, py, tile, col, isLight ? 0.88 : 0.94);
        continue;
      }

      const inFigure = ly > -0.42 && ly < -0.03 && Math.abs(lx - 0.12) < 0.11 * (1 - (-ly - 0.03) * 1.15);
      if (inFigure) {
        paintTile(ctx, px, py, tile, pal.figure, 0.92);
        continue;
      }
      if (Math.hypot(lx - 0.12, ly + 0.5) < 0.095) {
        paintTile(ctx, px, py, tile, pal.figure, 0.94);
        continue;
      }
      const oarDist = Math.abs((lx - 0.14) * 0.55 + (ly + 0.18) * 0.84);
      if (oarDist < 0.035 && lx > -0.36 && lx < 0.62 && ly > -0.28 && ly < 0.14) {
        paintTile(ctx, px, py, tile, pal.boatDark, 0.9);
        continue;
      }
      if (Math.hypot(lx + 0.66, ly + 0.12) < 0.095) {
        paintTile(ctx, px, py, tile, pal.lantern, 0.95);
      }
    }
  }
}

function drawBirds(
  ctx: CanvasRenderingContext2D,
  pal: LandscapePalette,
  width: number,
  height: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const count = compact ? 3 : 5;
  ctx.strokeStyle = `rgba(${pal.bird.r},${pal.bird.g},${pal.bird.b},${isLight ? 0.72 : 0.8})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i += 1) {
    const x = (((0.12 + i * 0.045 + t * 0.012) % 1) + 1) % 1 * width;
    const y = (0.16 + (i % 2) * 0.035 + i * 0.018) * height + Math.sin(t * 0.7 + i) * 8;
    const flap = Math.sin(t * 2.5 + i * 1.3) * 3.5;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - flap);
    ctx.lineTo(x, y + 1.5);
    ctx.lineTo(x + 7, y - flap);
    ctx.stroke();
  }
}

/**
 * Alpine lake landscape mosaic: layered faceted peaks with snow caps,
 * shoreline pines, a slow rowing skiff with lantern, mirror lake, drifting
 * mist ribbons and distant birds.
 */
export function renderLandscapeScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact } = state;
  const pal = isLight ? LIGHT_LANDSCAPE : DARK_LANDSCAPE;
  const cell = compact ? 4.4 : 5.4;
  const tile = compact ? 3.5 : 4.5;
  const off = getSceneOffscreen(ctx, width, height);
  const lCtx = off.ctx;

  drawPeaks(lCtx, FAR_PEAKS, pal, width, height, cell, tile, true);
  drawPeaks(lCtx, MAIN_PEAKS, pal, width, height, cell, tile, false);
  drawShoreAndPines(lCtx, pal, width, height, cell, tile, t);
  drawLake(lCtx, pal, width, height, cell, tile, t, isLight);
  if (!compact) drawMist(lCtx, pal, width, height, cell, tile, t, isLight);
  drawBoat(lCtx, pal, width, height, cell, tile, t, isLight, compact);

  compositeGlassPass(ctx, off.canvas, width, height, isLight, compact, GLASS_SILK);

  drawVerticalParticles(
    ctx,
    width,
    height,
    t,
    isLight,
    compact,
    isLight ? { r: 108, g: 142, b: 168 } : { r: 198, g: 224, b: 244 },
  );
  drawBirds(ctx, pal, width, height, t, isLight, compact);
}
