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
  GLASS_BOTANICAL,
} from "./sceneGlassCompositor";
import {
  CYPRESSES,
  DARK_VILLAGE,
  HOUSES,
  LIGHT_VILLAGE,
  TOWER,
  clamp01,
  farHillY,
  hillY,
  houseWindow,
  type HouseSpec,
  type VillagePalette,
} from "./villageDesign";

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

function drawTerrain(
  ctx: CanvasRenderingContext2D,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  isLight: boolean,
): void {
  const minGy = Math.max(0, Math.floor((height * 0.5) / cell));
  const maxGy = Math.ceil(height / cell);
  const maxGx = Math.ceil(width / cell);
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const ny = py / height;
    for (let gx = 0; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const nx = px / width;
      const nearY = hillY(nx);
      const farY = farHillY(nx);
      const hash = hash2d(gx, gy);
      if (ny >= farY && ny < nearY) {
        const d = clamp01((ny - farY) / Math.max(nearY - farY, 0.001));
        const col = mixRgb(pal.hillFar, pal.hillMid, d * 0.45);
        paintTile(ctx, px, py, tile, col, isLight ? 0.34 : 0.46, (hash - 0.5) * 4);
        continue;
      }
      if (ny >= nearY) {
        const d = clamp01((ny - nearY) / Math.max(1 - nearY, 0.001));
        let col = mixRgb(pal.hillMid, pal.hillNear, d * 0.88);
        if (hash > 0.74) col = mixRgb(col, pal.hillFar, 0.35);
        paintTile(ctx, px, py, tile, col, (isLight ? 0.52 : 0.74) * (0.62 + d * 0.38), (hash - 0.5) * 5);
      }
    }
  }
}

function drawPath(
  ctx: CanvasRenderingContext2D,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  isLight: boolean,
): void {
  const minGx = Math.max(0, Math.floor((width * 0.35) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((width * 0.68) / cell));
  const minGy = Math.max(0, Math.floor((height * 0.71) / cell));
  const maxGy = Math.ceil(height / cell);
  const pathHalf = unit * 0.02;
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const s = clamp01((height - py) / (height * 0.27));
    const centerX = width * (0.47 + 0.06 * s + 0.07 * Math.sin(s * Math.PI));
    const wobble = Math.sin(py * 0.045) * unit * 0.008;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = Math.abs(px - centerX - wobble);
      if (dx > pathHalf) continue;
      const hash = hash2d(gx, gy);
      const edge = dx > pathHalf * 0.72;
      let col = mixRgb(pal.path, pal.stoneLight, 0.25 + hash * 0.35);
      if (edge) col = mixRgb(col, pal.stoneShade, 0.5);
      if (hash > 0.82) col = mixRgb(col, pal.stoneShade, 0.28);
      paintTile(ctx, px, py, tile, col, isLight ? 0.62 : 0.8, (hash - 0.5) * 6);
    }
  }
}

function drawCypress(
  ctx: CanvasRenderingContext2D,
  nx: number,
  scale: number,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
  isLight: boolean,
  seed: number,
): void {
  const H = unit * 0.135 * scale;
  const cx = nx * width + Math.sin(t * 0.42 + seed * 2.1) * H * 0.022;
  const ground = hillY(nx) * height + H * 0.02;
  const minGx = Math.max(0, Math.floor((cx - H * 0.24) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + H * 0.24) / cell));
  const minGy = Math.max(0, Math.floor((ground - H * 1.02) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil(ground / cell));
  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const u = (ground - py) / H;
    if (u < 0 || u > 1) continue;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const lx = (px - cx) / H;
      if (u < 0.1 && Math.abs(lx) < 0.024) {
        paintTile(ctx, px, py, tile, pal.treeDark, 0.85);
        continue;
      }
      const halfW = H * 0.14 * Math.pow(Math.sin(Math.min(1, u * 1.02) * Math.PI * 0.92), 0.62);
      if (Math.abs(lx) > halfW / H) continue;
      const side = lx < 0 ? 0.7 : 0.28;
      let col = mixRgb(pal.treeDark, pal.treeMid, side + u * 0.14);
      if (lx < -halfW / H * 0.55) col = mixRgb(col, pal.treeMid, 0.28);
      paintTile(ctx, px, py, tile, col, isLight ? 0.84 : 0.94, (hash2d(gx, gy) - 0.5) * 7);
    }
  }
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  spec: HouseSpec,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
  isLight: boolean,
): void {
  const bw = unit * 0.086 * spec.scale;
  const bh = unit * 0.072 * spec.scale;
  const roofH = bh * 0.68;
  const cx = spec.nx * width;
  const baseY = hillY(spec.nx) * height + bh * 0.08;
  const minGx = Math.max(0, Math.floor((cx - bw * 0.7 - cell) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + bw * 0.7 + cell) / cell));
  const minGy = Math.max(0, Math.floor((baseY - bh - roofH - cell) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((baseY + cell) / cell));
  const wallCols = [pal.wallLight, pal.wallWarm, mixRgb(pal.wallLight, pal.wallShade, 0.32)];
  const roofCol = [pal.roofLight, pal.roofMid, pal.roofShade][spec.roof % 3];
  const roofAlt = spec.roof % 2 === 0 ? pal.roofMid : pal.roofShade;
  const chimX = cx + bw * 0.32;
  const chimTop = baseY - bh - roofH * 0.7;
  const chimBottom = baseY - bh - roofH * 0.22;

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const x = (px - cx) / (bw * 0.5);
      const y = (baseY - py) / bh;
      const hash = hash2d(gx, gy);

      if (spec.chimney && Math.abs(px - chimX) < bw * 0.075 && py <= chimBottom && py >= chimTop) {
        const cap = py < chimTop + cell * 0.8;
        paintTile(ctx, px, py, tile, cap ? pal.stoneShade : mixRgb(pal.roofShade, pal.stoneShade, 0.42), 0.9, (hash - 0.5) * 6);
        continue;
      }

      if (y > 1 && y <= 1 + roofH / bh) {
        const rk = (y - 1) / (roofH / bh);
        const halfRoof = 1.17 * (1 - rk);
        if (Math.abs(x) > halfRoof) continue;
        const roofRow = Math.sin(y * 58 + spec.nx * 30);
        let col = x < 0 ? mixRgb(roofCol, pal.roofLight, 0.34) : mixRgb(roofCol, roofAlt, 0.45);
        if (roofRow > 0.78) col = mixRgb(col, pal.roofShade, 0.36);
        if (rk > 0.9) col = mixRgb(col, pal.roofLight, 0.3);
        if (rk < 0.08) col = mixRgb(col, pal.roofShade, 0.45);
        paintTile(ctx, px, py, tile, col, 0.92, (hash - 0.5) * 7);
        continue;
      }

      if (y < 0 || y > 1 || Math.abs(x) > 1) continue;
      let col = wallCols[spec.wall % wallCols.length];
      if (x > 0.36) col = mixRgb(col, pal.wallShade, 0.52);
      else if (x < -0.55) col = mixRgb(col, pal.wallLight, 0.22);
      if (hash > 0.82) col = mixRgb(col, pal.wallShade, 0.16);

      if (y < 0.17) {
        col = mixRgb(pal.stoneShade, pal.stoneLight, hash * 0.45);
      } else if (Math.abs(x) < 0.19 && y < 0.46) {
        col = mixRgb(pal.door, pal.frame, 0.26 + (Math.sin(y * 44) > 0.65 ? 0.2 : 0));
        if (Math.abs(x) > 0.15) col = pal.frame;
      } else {
        const winTop = houseWindow(x, y, -0.48, 0.63, t, spec.nx * 11, spec.lit, pal);
        const winTopR = houseWindow(x, y, 0.48, 0.63, t, spec.nx * 13 + 1, spec.lit, pal);
        const winLowL = houseWindow(x, y, -0.48, 0.31, t, spec.nx * 17 + 2, spec.lit, pal);
        const winLowR = houseWindow(x, y, 0.48, 0.31, t, spec.nx * 19 + 3, spec.lit, pal);
        col = winTop ?? winTopR ?? winLowL ?? winLowR ?? col;
      }
      paintTile(ctx, px, py, tile, col, isLight ? 0.86 : 0.94, (hash - 0.5) * 5);
    }
  }
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
  isLight: boolean,
): void {
  const bw = unit * 0.066 * TOWER.scale;
  const th = unit * 0.225 * TOWER.scale;
  const cx = TOWER.nx * width;
  const baseY = hillY(TOWER.nx) * height + th * 0.03;
  const minGx = Math.max(0, Math.floor((cx - bw * 0.72 - cell) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + bw * 0.72 + cell) / cell));
  const minGy = Math.max(0, Math.floor((baseY - th * 1.12 - cell) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((baseY + cell) / cell));

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const x = (px - cx) / (bw * 0.5);
      const y = (baseY - py) / th;
      const hash = hash2d(gx, gy);

      if (y > 0.76) {
        const rk = (y - 0.76) / 0.3;
        if (rk > 1.18) continue;
        if (rk > 1.02) {
          if (Math.abs(x) < 0.14) paintTile(ctx, px, py, tile, pal.frame, 0.9);
          continue;
        }
        const halfRoof = 1.15 * (1 - clamp01(rk / 1.02));
        if (Math.abs(x) > halfRoof) continue;
        let col = x < 0 ? pal.roofLight : pal.roofMid;
        if (rk > 0.82) col = mixRgb(col, pal.lamp, 0.22);
        paintTile(ctx, px, py, tile, col, 0.93, (hash - 0.5) * 7);
        continue;
      }

      if (y < 0 || Math.abs(x) > 1) continue;
      let col = mixRgb(pal.wallWarm, pal.stoneLight, 0.45);
      if (x > 0.35) col = mixRgb(col, pal.wallShade, 0.56);
      const mortar = Math.abs(Math.sin(y * Math.PI * 17)) > 0.88;
      if (mortar || hash > 0.8) col = mixRgb(col, pal.stoneShade, 0.34);

      if (Math.hypot(x * 0.9, (y - 0.32) / 0.3) < 0.24) {
        col = mixRgb(pal.windowGlow, pal.windowDim, 0.25 + 0.15 * Math.sin(t * 1.3));
      } else if (y > 0.52 && y < 0.71 && Math.abs(x) < 0.4) {
        col = y > 0.54 && y < 0.68 && Math.abs(x) < 0.16
          ? mixRgb(pal.lamp, pal.windowDim, 0.3)
          : mixRgb(pal.frame, pal.stoneShade, 0.32);
      } else if (Math.abs(x) < 0.2 && y < 0.19) {
        col = mixRgb(pal.door, pal.frame, 0.32);
      }
      paintTile(ctx, px, py, tile, col, isLight ? 0.86 : 0.94, (hash - 0.5) * 5);
    }
  }
}

function drawLampPost(
  ctx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
  seed: number,
): void {
  const cx = nx * width;
  const baseY = ny * height;
  const h = unit * 0.135;
  const minGx = Math.max(0, Math.floor((cx - cell * 2) / cell));
  const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + cell * 2) / cell));
  const minGy = Math.max(0, Math.floor((baseY - h - cell * 2) / cell));
  const maxGy = Math.min(Math.ceil(height / cell), Math.ceil(baseY / cell));
  const pulse = 0.82 + 0.18 * Math.sin(t * 1.7 + seed);

  for (let gy = minGy; gy <= maxGy; gy += 1) {
    const py = gy * cell + cell * 0.5;
    const y = (baseY - py) / h;
    for (let gx = minGx; gx <= maxGx; gx += 1) {
      const px = gx * cell + cell * 0.5;
      const dx = (px - cx) / (cell * 0.5);
      if (y < 0 || y > 1.06) continue;
      if (y < 0.82 && Math.abs(dx) <= 0.55) {
        paintTile(ctx, px, py, tile, pal.iron, 0.9);
        continue;
      }
      if (y >= 0.78 && y <= 1.04 && Math.abs(dx) <= 1.55) {
        const lampCol = y > 0.88 && Math.abs(dx) < 0.9
          ? mixRgb(pal.lamp, pal.windowGlow, pulse)
          : mixRgb(pal.iron, pal.lamp, 0.35);
        paintTile(ctx, px, py, tile, lampCol, 0.94, (hash2d(gx, gy) - 0.5) * 4);
      }
    }
  }
}

function drawSmoke(
  ctx: CanvasRenderingContext2D,
  pal: VillagePalette,
  width: number,
  height: number,
  cell: number,
  tile: number,
  unit: number,
  t: number,
): void {
  const sources: Array<{ x: number; y: number; seed: number }> = [];
  for (const spec of HOUSES) {
    if (!spec.chimney) continue;
    const bw = unit * 0.086 * spec.scale;
    const bh = unit * 0.072 * spec.scale;
    const roofH = bh * 0.68;
    const baseY = hillY(spec.nx) * height + bh * 0.08;
    sources.push({ x: spec.nx * width + bw * 0.32, y: baseY - bh - roofH * 0.84, seed: spec.nx * 7 });
  }
  for (const src of sources) {
    for (let k = 0; k < 5; k += 1) {
      const phase = (t * 0.09 + k / 5 + src.seed * 0.7) % 1;
      const x = src.x + Math.sin(t * 0.45 + k * 1.9 + src.seed) * (4 + phase * 18) + phase * width * 0.022;
      const y = src.y - phase * unit * 0.13;
      const alpha = Math.pow(1 - phase, 1.2) * 0.26;
      const gx = Math.round(x / cell);
      const gy = Math.round(y / cell);
      const size = tile * (1.05 + phase * 0.75);
      ctx.fillStyle = `rgba(${pal.smoke.r},${pal.smoke.g},${pal.smoke.b},${alpha.toFixed(2)})`;
      ctx.fillRect(gx * cell + cell * 0.5 - size * 0.5, gy * cell + cell * 0.5 - size * 0.5, size, size);
      if (phase > 0.35) {
        ctx.fillStyle = `rgba(${pal.smoke.r},${pal.smoke.g},${pal.smoke.b},${(alpha * 0.6).toFixed(2)})`;
        ctx.fillRect((gx + 1) * cell + cell * 0.5 - size * 0.5, (gy - 0.5) * cell + cell * 0.5 - size * 0.5, size, size);
      }
    }
  }
}

/**
 * Hillside village at dusk: terracotta cottages with glowing windows, a stone
 * bell tower, cypresses, cobblestone lane, street lamps and drifting chimney smoke.
 */
export function renderVillageScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact } = state;
  const pal = isLight ? LIGHT_VILLAGE : DARK_VILLAGE;
  const cell = compact ? 4.4 : 5.2;
  const tile = compact ? 3.5 : 4.4;
  const unit = Math.min(width, height * 1.45) * (compact ? 0.7 : 0.86);
  const off = getSceneOffscreen(ctx, width, height);
  const vCtx = off.ctx;

  drawTerrain(vCtx, pal, width, height, cell, tile, isLight);
  drawPath(vCtx, pal, width, height, cell, tile, unit, isLight);
  const cypresses = compact ? CYPRESSES.filter((_, idx) => idx % 2 === 0) : CYPRESSES;
  for (let i = 0; i < cypresses.length; i += 1) {
    drawCypress(vCtx, cypresses[i], 0.78 + hash2d(i, 4.9) * 0.38, pal, width, height, cell, tile, unit, t, isLight, i * 1.37);
  }
  const houses = compact ? HOUSES.filter((_, idx) => idx % 2 === 0) : HOUSES;
  for (const house of houses) {
    drawHouse(vCtx, house, pal, width, height, cell, tile, unit, t, isLight);
  }
  drawTower(vCtx, pal, width, height, cell, tile, unit, t, isLight);
  drawLampPost(vCtx, 0.405, 0.905, pal, width, height, cell, tile, unit * 0.9, t, 0.4);
  if (!compact) {
    drawLampPost(vCtx, 0.64, 0.84, pal, width, height, cell, tile, unit * 0.85, t, 2.2);
  }
  drawSmoke(vCtx, pal, width, height, cell, tile, unit, t);

  compositeGlassPass(ctx, off.canvas, width, height, isLight, compact, GLASS_BOTANICAL);

  drawVerticalParticles(
    ctx,
    width,
    height,
    t,
    isLight,
    compact,
    isLight ? { r: 148, g: 100, b: 52 } : { r: 244, g: 212, b: 164 },
  );

  const sparks = compact ? 8 : 18;
  for (let i = 0; i < sparks; i += 1) {
    const depth = 0.35 + hash2d(i, 3.9) * 0.65;
    const x = hash2d(i, 1.3) * width + Math.sin(t * (0.26 + depth * 0.3) + i * 1.8) * (16 + depth * 24);
    const y = (0.42 + hash2d(i, 6.7) * 0.5) * height + Math.cos(t * (0.22 + depth * 0.3) + i * 1.4) * 12;
    const flicker = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.3 + depth * 1.2) + i * 2.1));
    const col = pal.lamp;
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(flicker * depth * (isLight ? 0.18 : 0.25)).toFixed(2)})`;
    ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(flicker * depth * (isLight ? 0.68 : 0.86)).toFixed(2)})`;
    ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
}
