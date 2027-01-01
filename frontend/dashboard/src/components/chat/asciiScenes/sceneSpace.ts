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
  GLASS_KOI,
} from "./sceneGlassCompositor";
import {
  CONSTELLATIONS,
  DARK_SPACE,
  LIGHT_SPACE,
  MOON,
  OBSERVATORY,
  RIDGE_PINES,
  clamp01,
  ridgeY,
  type SpacePalette,
} from "./spaceDesign";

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

function drawNebula(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  t: number,
  isLight: boolean,
): void {
  const clouds = [
    { cx: 0.32, cy: 0.38, rx: 0.28, ry: 0.19, col: pal.nebulaA, phase: 0.3 },
    { cx: 0.7, cy: 0.3, rx: 0.24, ry: 0.16, col: pal.nebulaB, phase: 2.6 },
    { cx: 0.52, cy: 0.48, rx: 0.25, ry: 0.15, col: pal.nebulaA, phase: 4.8 },
  ];
  for (const cloud of clouds) {
    const driftX = Math.sin(t * 0.04 + cloud.phase) * width * 0.018;
    const driftY = Math.cos(t * 0.03 + cloud.phase) * height * 0.012;
    const cx = cloud.cx * width + driftX;
    const cy = cloud.cy * height + driftY;
    const rx = cloud.rx * width;
    const ry = cloud.ry * height;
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
        const grain = hash2d(gx * 0.7, gy * 1.3);
        if (grain < 0.34) continue;
        const alpha = (1 - d) ** 1.7 * (isLight ? 0.18 : 0.2) * (0.5 + grain * 0.5);
        if (alpha < 0.015) continue;
        const col = mixRgb(cloud.col, pal.nebulaB, grain * 0.45);
        paintTile(ctx, px, py, tile, col, alpha);
      }
    }
  }
}

function drawMoon(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  isLight: boolean,
): void {
  const mx = MOON.nx * width;
  const my = MOON.ny * height;
  const R = unit * 0.078;
  const cutX = mx + R * 0.42;
  const cutY = my - R * 0.14;
  const cutR = R * 0.93;
  const bound = R * 1.36;
  const minGx = Math.max(0, Math.floor((mx - bound) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((mx + bound) / cell));
  const minGy = Math.max(0, Math.floor((my - bound) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((my + bound) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = px - mx;
      const dy = py - my;
      const dist = Math.hypot(dx, dy);
      if (dist > bound) continue;
      const inOuter = dist <= R;
      const inCut = Math.hypot(px - cutX, py - cutY) <= cutR;
      if (inOuter && !inCut) {
        const edge = dist / R;
        let col = mixRgb(pal.moon, pal.moonShade, clamp01(edge * 0.5 + (dx > 0 ? 0.22 : 0)));
        if (py > my && Math.cos((px - mx) / R) > 0.55) col = mixRgb(col, pal.moonShade, 0.28);
        paintTile(ctx, px, py, tile, col, 0.95);
      } else if (!inOuter && !inCut && dist < R * 1.32 && hash2d(gx, gy) > 0.22) {
        const alpha = (1 - (dist - R) / (R * 0.32)) * (isLight ? 0.12 : 0.15);
        paintTile(ctx, px, py, tile, pal.moonGlow, alpha);
      }
    }
  }
}

function drawRidge(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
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
      const top = ridgeY(nx);
      if (ny < top) continue;
      const d = clamp01((ny - top) / Math.max(1 - top, 0.001));
      let col = mixRgb(pal.ridge, pal.ridgeLit, clamp01((1 - d) * 0.35));
      const hash = hash2d(gx, gy);
      if (hash > 0.8) col = mixRgb(col, pal.ridgeLit, 0.22);
      if (ny - top < 2.2 / cell * 0.02) col = mixRgb(col, pal.ridgeLit, 0.55);
      paintTile(ctx, px, py, tile, col, isLight ? 0.78 : 0.94, (hash - 0.5) * 5);
    }
  }
}

function drawRidgePines(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  isLight: boolean,
): void {
  for (let i = 0; i < RIDGE_PINES.length; i += 1) {
    const nx = RIDGE_PINES[i];
    if (Math.abs(nx - OBSERVATORY.nx) < 0.06) continue;
    const H = unit * (0.055 + hash2d(i, 2.2) * 0.07);
    const cx = nx * width;
    const ground = ridgeY(nx) * height + 3;
    const minGx = Math.max(0, Math.floor((cx - H * 0.3) / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + H * 0.3) / cell));
    const minGy = Math.max(0, Math.floor((ground - H * 1.05) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil(ground / cell));
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      const u = (ground - py) / H;
      if (u < 0 || u > 1.02) continue;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const lx = (px - cx) / H;
        if (u < 0.16 && Math.abs(lx) < 0.03) {
          paintTile(ctx, px, py, tile, pal.ridge, 0.94);
          continue;
        }
        const v = (u - 0.12) / 0.9;
        if (v < 0 || v > 1) continue;
        const tiers = 4;
        const tp = v * tiers;
        const tier = Math.min(tiers - 1, Math.floor(tp));
        const f = tp - tier;
        const tierMax = 0.25 * (1 - tier / (tiers + 0.45));
        if (Math.abs(lx) > tierMax * (1 - f * 0.94)) continue;
        const col = mixRgb(pal.pine, pal.ridgeLit, f * 0.18 + (lx < 0 ? 0.14 : 0));
        paintTile(ctx, px, py, tile, col, isLight ? 0.86 : 0.96);
      }
    }
  }
}

function drawObservatory(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
): void {
  const cx = OBSERVATORY.nx * width;
  const baseY = ridgeY(OBSERVATORY.nx) * height + unit * 0.016;
  const R = unit * 0.068;
  const wallH = R * 0.86;
  const aimAngle = 0.95 + Math.sin(t * 0.18) * 0.12;
  const aimX = Math.cos(aimAngle);
  const aimY = Math.sin(aimAngle);
  const reach = R * 1.4;
  const minGx = Math.max(0, Math.floor((cx - R * 1.6) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + R * 1.6) / cell));
  const minGy = Math.max(0, Math.floor((baseY - wallH - R * 1.7) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((baseY + cell) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = px - cx;
      const dy = baseY - py;
      const ddy = dy - wallH;
      const hash = hash2d(gx, gy);

      // Telescope tube protruding from the dome slit
      const proj = dx * aimX + ddy * aimY;
      const perp = Math.abs(dx * -aimY + ddy * aimX);
      if (proj > R * 0.35 && proj < reach && perp < R * 0.105) {
        const lens = proj > reach - R * 0.16;
        const col = lens
          ? mixRgb(pal.telescope, pal.starBright, 0.62)
          : mixRgb(pal.observatoryShade, pal.telescope, 0.35 + (1 - perp / (R * 0.105)) * 0.3);
        paintTile(ctx, px, py, tile, col, 0.92, (hash - 0.5) * 5);
        continue;
      }
      if (Math.hypot(dx - aimX * R * 0.28, ddy - aimY * R * 0.28) < R * 0.2 && perp > R * 0.07) {
        paintTile(ctx, px, py, tile, pal.observatoryShade, 0.9);
        continue;
      }

      if (dx * dx + ddy * ddy <= R * R && ddy >= -R * 0.02) {
        const angle = Math.atan2(ddy, dx);
        const slitDiff = Math.abs(Math.atan2(Math.sin(angle - aimAngle), Math.cos(angle - aimAngle)));
        if (slitDiff < 0.17) {
          paintTile(ctx, px, py, tile, pal.observatoryShade, 0.92);
          continue;
        }
        const lit = clamp01(0.45 + (dx / R) * 0.42 + (ddy / R) * 0.18);
        let col = mixRgb(pal.observatory, pal.observatoryLit, lit);
        if (Math.abs(Math.sin(angle * 9)) < 0.09) col = mixRgb(col, pal.observatoryShade, 0.38);
        if (dx * dx + ddy * ddy > R * R * 0.86) col = mixRgb(col, pal.observatoryLit, 0.25);
        paintTile(ctx, px, py, tile, col, 0.94, (hash - 0.5) * 6);
        continue;
      }

      if (dy >= 0 && dy <= wallH + R * 0.06 && Math.abs(dx) <= R * 0.88) {
        const row = Math.sin(dy * 0.34 + hash * 1.8);
        let col = mixRgb(pal.observatoryShade, pal.observatory, clamp01(0.38 + (dx / R) * 0.35));
        if (row > 0.78) col = mixRgb(col, pal.observatoryShade, 0.34);
        if (dx < -R * 0.76) col = mixRgb(col, pal.observatoryLit, 0.28);
        if (Math.hypot(dx - R * 0.28, dy - wallH * 0.46) < R * 0.22) {
          const glow = 0.85 + 0.15 * Math.sin(t * 1.4);
          col = mixRgb(pal.window, pal.observatoryShade, 0.25 + (1 - glow) * 0.4);
        } else if (Math.abs(dx + R * 0.32) < R * 0.16 && dy < wallH * 0.36) {
          col = mixRgb(pal.observatoryShade, pal.ridge, 0.55);
        } else if (Math.abs(dx) < R * 0.92 && dy < R * 0.07) {
          col = pal.observatoryShade;
        }
        paintTile(ctx, px, py, tile, col, 0.94, (hash - 0.5) * 5);
      }
    }
  }
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: Rgb,
  alpha: number,
  bright: boolean,
): void {
  ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(2)})`;
  ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
  if (!bright) return;
  ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(alpha * 0.58).toFixed(2)})`;
  ctx.fillRect(x - size * 2.2, y - 0.6, size * 1.2, 1.2);
  ctx.fillRect(x + size, y - 0.6, size * 1.2, 1.2);
  ctx.fillRect(x - 0.6, y - size * 2.2, 1.2, size * 1.2);
  ctx.fillRect(x - 0.6, y + size, 1.2, size * 1.2);
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  pal: SpacePalette,
  width: number,
  height: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const starCount = compact ? 64 : 190;
  for (let i = 0; i < starCount; i += 1) {
    const sx = hash2d(i, 1.9) * width;
    const sy = (0.02 + hash2d(i, 5.7) * 0.72) * height;
    const depth = 0.35 + hash2d(i, 9.1) * 0.65;
    const twinkle = 0.5 + 0.5 * Math.sin(t * (0.7 + depth * 1.7) + i * 2.2);
    const bright = hash2d(i, 12.3) > 0.9;
    const alpha = (isLight ? 0.4 : 0.5) * (0.35 + twinkle * 0.65) * depth;
    const size = bright ? 3.2 : depth > 0.78 ? 2.2 : 1.6;
    drawStar(
      ctx,
      sx,
      sy,
      size,
      bright ? pal.starBright : twinkle > 0.68 ? pal.star : pal.starDim,
      bright ? Math.min(0.96, alpha * 1.7) : alpha,
      bright,
    );
  }

  for (let cIdx = 0; cIdx < CONSTELLATIONS.length; cIdx += 1) {
    const points = CONSTELLATIONS[cIdx];
    for (let p = 0; p < points.length - 1; p += 1) {
      const [ax, ay] = points[p];
      const [bx, by] = points[p + 1];
      const axPx = ax * width;
      const ayPx = ay * height;
      const bxPx = bx * width;
      const byPx = by * height;
      const len = Math.hypot(bxPx - axPx, byPx - ayPx);
      const steps = Math.max(4, Math.floor(len / 9));
      for (let s = 0; s <= steps; s += 1) {
        const k = s / steps;
        const pulse = 0.55 + 0.45 * Math.sin(t * 1.1 + p * 0.8 + s * 0.4);
        ctx.fillStyle = `rgba(${pal.constellation.r},${pal.constellation.g},${pal.constellation.b},${((isLight ? 0.42 : 0.4) * pulse).toFixed(2)})`;
        ctx.fillRect(axPx + (bxPx - axPx) * k - 1, ayPx + (byPx - ayPx) * k - 1, 2, 2);
      }
    }
    for (let p = 0; p < points.length; p += 1) {
      const [nx, ny] = points[p];
      const pulse = 0.72 + 0.28 * Math.sin(t * 1.3 + p * 1.6 + cIdx);
      drawStar(ctx, nx * width, ny * height, 3.6, pal.starBright, pulse, true);
    }
  }

  for (let i = 0; i < 3; i += 1) {
    const cycle = (t * (0.07 + i * 0.012) + i * 0.41) % 1;
    const windowSpan = 0.2;
    if (cycle > windowSpan) continue;
    const p = cycle / windowSpan;
    const startX = (0.1 + hash2d(i, 3.4) * 0.7) * width;
    const startY = (0.06 + hash2d(i, 8.2) * 0.28) * height;
    const dx = (i % 2 === 0 ? 0.72 : 0.52) * width * 0.25;
    const dy = (0.34 + hash2d(i, 4.7) * 0.2) * height * 0.5;
    const headX = startX + dx * p;
    const headY = startY + dy * p;
    for (let s = 0; s < 12; s += 1) {
      const tailP = p - s * 0.026;
      if (tailP < 0) break;
      const tx = startX + dx * tailP;
      const ty = startY + dy * tailP;
      const fade = (1 - s / 12) * (1 - p * 0.35);
      ctx.fillStyle = `rgba(${pal.meteorTail.r},${pal.meteorTail.g},${pal.meteorTail.b},${(fade * 0.62).toFixed(2)})`;
      const size = Math.max(1, 2.2 - s * 0.12);
      ctx.fillRect(tx - size * 0.5, ty - size * 0.5, size, size);
    }
    ctx.fillStyle = `rgba(${pal.meteor.r},${pal.meteor.g},${pal.meteor.b},0.96)`;
    ctx.fillRect(headX - 2.4, headY - 2.4, 4.8, 4.8);
  }
}

/**
 * Starlit observatory: crescent moon, nebula dust, constellations, periodic
 * meteors and a hillside dome with tracking telescope above a pine ridge.
 */
export function renderSpaceScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact } = state;
  const pal = isLight ? LIGHT_SPACE : DARK_SPACE;
  const cell = compact ? 4.2 : 5.2;
  const tile = compact ? 3.4 : 4.3;
  const unit = Math.min(width, height * 1.45) * (compact ? 0.72 : 0.86);
  const off = getSceneOffscreen(ctx, width, height);
  const sCtx = off.ctx;

  drawNebula(sCtx, pal, width, height, cell, tile, t, isLight);
  drawMoon(sCtx, pal, width, height, cell, tile, unit, isLight);
  drawRidge(sCtx, pal, width, height, cell, tile, isLight);
  drawRidgePines(sCtx, pal, width, height, cell, tile, unit, isLight);
  drawObservatory(sCtx, pal, width, height, cell, tile, unit, t);

  compositeGlassPass(ctx, off.canvas, width, height, isLight, compact, GLASS_KOI);

  drawSky(ctx, pal, width, height, t, isLight, compact);
  drawVerticalParticles(
    ctx,
    width,
    height,
    t,
    isLight,
    compact,
    isLight ? { r: 86, g: 104, b: 164 } : { r: 168, g: 190, b: 250 },
  );
}
