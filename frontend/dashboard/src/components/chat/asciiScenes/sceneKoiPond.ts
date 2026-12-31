import {
  drawAsciiRipples,
  drawVerticalParticles,
  hash2d,
  mixRgb,
  type Rgb,
  type SceneFrameState,
} from "./asciiSceneTypes";

interface SpinePoint {
  x: number;
  y: number;
}

type KoiVariety = "kohaku" | "yamabuki" | "asagi" | "sakura" | "utsuri";

interface VarietyPalette {
  base: Rgb;
  baseShade: Rgb;
  patchA: Rgb;
  patchADeep: Rgb;
  patchB: Rgb;
  fin: Rgb;
}

const VARIETIES: Record<KoiVariety, VarietyPalette> = {
  // Classic vermilion & pearl white Kohaku
  kohaku: {
    base: { r: 242, g: 244, b: 248 },
    baseShade: { r: 168, g: 174, b: 186 },
    patchA: { r: 234, g: 94, b: 36 },
    patchADeep: { r: 186, g: 62, b: 20 },
    patchB: { r: 234, g: 94, b: 36 },
    fin: { r: 214, g: 218, b: 226 },
  },
  // Molten gold & warm honey Yamabuki Ogon
  yamabuki: {
    base: { r: 244, g: 192, b: 56 },
    baseShade: { r: 186, g: 122, b: 22 },
    patchA: { r: 254, g: 232, b: 138 },
    patchADeep: { r: 216, g: 148, b: 32 },
    patchB: { r: 172, g: 94, b: 18 },
    fin: { r: 248, g: 224, b: 152 },
  },
  // Cool cobalt-blue & silver Asagi
  asagi: {
    base: { r: 216, g: 228, b: 246 },
    baseShade: { r: 134, g: 152, b: 186 },
    patchA: { r: 62, g: 126, b: 242 },
    patchADeep: { r: 34, g: 78, b: 184 },
    patchB: { r: 28, g: 46, b: 88 },
    fin: { r: 172, g: 204, b: 246 },
  },
  // Soft blossom rose & ivory Sakura Koi
  sakura: {
    base: { r: 246, g: 238, b: 242 },
    baseShade: { r: 186, g: 162, b: 176 },
    patchA: { r: 236, g: 112, b: 156 },
    patchADeep: { r: 190, g: 68, b: 112 },
    patchB: { r: 164, g: 62, b: 102 },
    fin: { r: 248, g: 204, b: 222 },
  },
  // Crisp pearl & deep charcoal-sumi Shiro Utsuri
  utsuri: {
    base: { r: 234, g: 238, b: 244 },
    baseShade: { r: 152, g: 158, b: 170 },
    patchA: { r: 34, g: 38, b: 46 },
    patchADeep: { r: 18, g: 20, b: 26 },
    patchB: { r: 58, g: 116, b: 104 },
    fin: { r: 188, g: 196, b: 208 },
  },
};

interface SimKoi {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  speed: number;
  length: number;
  width: number;
  swimPhase: number;
  swimFreq: number;
  seed: number;
  variety: KoiVariety;
  targetAngle: number;
  wanderTimer: number;
  spine: SpinePoint[];
}

interface FoodPellet {
  x: number;
  y: number;
  bornAt: number;
}

interface LilyPad {
  nx: number;
  ny: number;
  radius: number;
  notchAngle: number;
  phase: number;
  lotus?: "sakura" | "ivory";
}

interface RiverStone {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  angle: number;
  tone: number;
}

const PAD_DARK_DARK: Rgb = { r: 28, g: 78, b: 60 };
const PAD_BRIGHT_DARK: Rgb = { r: 58, g: 136, b: 98 };
const PAD_VEIN_DARK: Rgb = { r: 96, g: 172, b: 128 };

const PAD_DARK_LIGHT: Rgb = { r: 34, g: 98, b: 70 };
const PAD_BRIGHT_LIGHT: Rgb = { r: 74, g: 152, b: 112 };
const PAD_VEIN_LIGHT: Rgb = { r: 118, g: 188, b: 148 };

const LOTUS_SAKURA_OUTER: Rgb = { r: 226, g: 112, b: 148 };
const LOTUS_SAKURA_INNER: Rgb = { r: 252, g: 212, b: 226 };
const LOTUS_IVORY_OUTER: Rgb = { r: 218, g: 214, b: 202 };
const LOTUS_IVORY_INNER: Rgb = { r: 250, g: 248, b: 240 };
const LOTUS_CORE: Rgb = { r: 246, g: 202, b: 84 };

const LILY_PADS: LilyPad[] = [
  { nx: 0.11, ny: 0.18, radius: 64, notchAngle: 0.72, phase: 0.3, lotus: "sakura" },
  { nx: 0.17, ny: 0.25, radius: 40, notchAngle: -2.1, phase: 1.7 },
  { nx: 0.89, ny: 0.72, radius: 62, notchAngle: -2.4, phase: 2.9, lotus: "ivory" },
  { nx: 0.82, ny: 0.81, radius: 36, notchAngle: 1.1, phase: 4.1 },
  { nx: 0.91, ny: 0.17, radius: 44, notchAngle: 2.4, phase: 5.2 },
];

const RIVER_STONES: RiverStone[] = [
  { nx: 0.08, ny: 0.82, rx: 46, ry: 32, angle: 0.3, tone: 0.2 },
  { nx: 0.13, ny: 0.87, rx: 30, ry: 22, angle: -0.4, tone: 0.5 },
  { nx: 0.74, ny: 0.14, rx: 42, ry: 28, angle: 0.7, tone: 0.35 },
  { nx: 0.79, ny: 0.19, rx: 24, ry: 18, angle: -0.2, tone: 0.6 },
  { nx: 0.44, ny: 0.86, rx: 38, ry: 24, angle: 0.2, tone: 0.25 },
  { nx: 0.56, ny: 0.12, rx: 34, ry: 22, angle: -0.5, tone: 0.4 },
];

const SEGMENTS = 16;

function createKoiSchool(width: number, height: number, compact: boolean): SimKoi[] {
  const scale = compact ? 0.42 : Math.min(1.14, Math.max(0.78, width / 1400));
  const specs: Array<{
    nx: number;
    ny: number;
    heading: number;
    len: number;
    w: number;
    speed: number;
    variety: KoiVariety;
    seed: number;
  }> = compact
    ? [
        { nx: 0.24, ny: 0.34, heading: 0.35, len: 205, w: 30, speed: 34, variety: "kohaku", seed: 1.4 },
        { nx: 0.76, ny: 0.64, heading: -2.6, len: 190, w: 28, speed: 32, variety: "asagi", seed: 4.8 },
        { nx: 0.52, ny: 0.24, heading: 0.8, len: 170, w: 25, speed: 36, variety: "yamabuki", seed: 8.2 },
      ]
    : [
        { nx: 0.18, ny: 0.32, heading: 0.4, len: 312, w: 44, speed: 52, variety: "kohaku", seed: 1.2 },
        { nx: 0.78, ny: 0.28, heading: 2.7, len: 294, w: 41, speed: 48, variety: "asagi", seed: 4.1 },
        { nx: 0.28, ny: 0.76, heading: -0.45, len: 278, w: 39, speed: 44, variety: "yamabuki", seed: 7.5 },
        { nx: 0.74, ny: 0.72, heading: -2.55, len: 298, w: 42, speed: 46, variety: "sakura", seed: 10.9 },
        { nx: 0.52, ny: 0.16, heading: 0.12, len: 262, w: 37, speed: 54, variety: "utsuri", seed: 14.3 },
      ];

  return specs.map((s) => {
    const x = s.nx * width;
    const y = s.ny * height;
    const length = s.len * scale;
    const segLen = length / SEGMENTS;
    const spine: SpinePoint[] = [];
    for (let i = 0; i <= SEGMENTS; i += 1) {
      spine.push({
        x: x - Math.cos(s.heading) * segLen * i,
        y: y - Math.sin(s.heading) * segLen * i,
      });
    }
    return {
      x,
      y,
      vx: Math.cos(s.heading) * s.speed * scale,
      vy: Math.sin(s.heading) * s.speed * scale,
      heading: s.heading,
      speed: s.speed * scale,
      length,
      width: s.w * scale,
      swimPhase: s.seed,
      swimFreq: 3.1 + hash2d(s.seed, 2.3) * 0.85,
      seed: s.seed,
      variety: s.variety,
      targetAngle: s.heading,
      wanderTimer: 1.5 + hash2d(s.seed, 5.1) * 3,
      spine,
    };
  });
}

interface PondSim {
  width: number;
  height: number;
  compact: boolean;
  lastT: number;
  lastRippleCount: number;
  koi: SimKoi[];
  pellets: FoodPellet[];
  offCanvas: HTMLCanvasElement;
  offCtx: CanvasRenderingContext2D;
}

const SIM_CACHE = new WeakMap<CanvasRenderingContext2D, PondSim>();

function wrapAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function koiHalfWidth(u: number, maxW: number): number {
  if (u < 0 || u > 1) return 0;
  if (u < 0.14) return maxW * 0.84 * Math.sin((u / 0.14) * (Math.PI * 0.5));
  if (u < 0.32) return maxW * (0.84 + 0.16 * Math.sin(((u - 0.14) / 0.18) * (Math.PI * 0.5)));
  if (u < 0.74) {
    const k = (u - 0.32) / 0.42;
    return maxW * (1 - Math.pow(k, 1.15) * 0.74);
  }
  const k = (u - 0.74) / 0.26;
  return maxW * (0.26 + Math.sin(k * Math.PI * 0.76) * 0.62);
}

/**
 * Steering simulation with real fish-to-fish spine separation so koi never
 * overlap — when two approach, they bank smoothly around each other.
 */
function stepSimulation(sim: PondSim, state: SceneFrameState): void {
  const { width, height, t, ptr, ripples, compact } = state;
  const dt = Math.min(0.05, Math.max(0.001, t - sim.lastT));
  sim.lastT = t;

  if (!compact && ripples.length > 0 && ripples.length !== sim.lastRippleCount) {
    const newest = ripples[ripples.length - 1];
    if (t - newest.bornAt < 0.15 && newest.maxRadius >= 115) {
      sim.pellets.push({ x: newest.x, y: newest.y, bornAt: t });
      if (sim.pellets.length > 5) sim.pellets.shift();
    }
  }
  sim.lastRippleCount = ripples.length;
  sim.pellets = sim.pellets.filter((p) => t - p.bornAt < 9);

  const margin = compact ? 36 : 95;
  const avoidRadius = compact ? 74 : 162;

  for (let i = 0; i < sim.koi.length; i += 1) {
    const k = sim.koi[i];
    k.wanderTimer -= dt;
    if (k.wanderTimer <= 0) {
      k.wanderTimer = 2.4 + Math.random() * 3.0;
      k.targetAngle = k.heading + (Math.random() - 0.5) * 1.5;
    }

    let steerX = Math.cos(k.targetAngle);
    let steerY = Math.sin(k.targetAngle);
    let speedBoost = 1;

    // Food attraction (still respects separation below so fish don't stack on pellets)
    if (sim.pellets.length > 0) {
      let best: FoodPellet | null = null;
      let bestDist = Infinity;
      for (const p of sim.pellets) {
        const d = Math.hypot(p.x - k.x, p.y - k.y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best && bestDist < 540) {
        steerX = (best.x - k.x) / Math.max(bestDist, 1);
        steerY = (best.y - k.y) / Math.max(bestDist, 1);
        speedBoost = bestDist < 120 ? 1.15 : 1.38;
        if (bestDist < 24) {
          sim.pellets = sim.pellets.filter((p) => p !== best);
        }
      }
    }

    // Soft viewport boundary steering
    if (k.x < margin) steerX += ((margin - k.x) / margin) * 2.4;
    else if (k.x > width - margin) steerX -= ((k.x - (width - margin)) / margin) * 2.4;
    if (k.y < margin) steerY += ((margin - k.y) / margin) * 2.4;
    else if (k.y > height - margin) steerY -= ((k.y - (height - margin)) / margin) * 2.4;

    // Fish-to-fish spine-aware avoidance so koi curve naturally around each other
    let sepX = 0;
    let sepY = 0;
    for (let j = 0; j < sim.koi.length; j += 1) {
      if (i === j) continue;
      const other = sim.koi[j];
      // Check against head, mid-body, and tail spine nodes of the other koi
      for (let s = 0; s < other.spine.length; s += 2) {
        const node = other.spine[s];
        const dx = k.x - node.x;
        const dy = k.y - node.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.1 && dist < avoidRadius) {
          const strength = Math.pow((avoidRadius - dist) / avoidRadius, 1.45);
          sepX += (dx / dist) * strength * 4.2;
          sepY += (dy / dist) * strength * 4.2;
        }
      }
    }

    if (sepX !== 0 || sepY !== 0) {
      steerX += sepX;
      steerY += sepY;
      speedBoost = Math.max(speedBoost, 1.18);
      k.targetAngle = Math.atan2(steerY, steerX);
    }

    // Gentle cursor shy-away nudge when pointer approaches
    if (ptr.active && !compact && sim.pellets.length === 0) {
      const dx = k.x - ptr.x;
      const dy = k.y - ptr.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 135) {
        steerX += (dx / dist) * 2.8;
        steerY += (dy / dist) * 2.8;
        speedBoost = Math.max(speedBoost, 1.24);
      }
    }

    const desiredAngle = Math.atan2(steerY, steerX);
    const diff = wrapAngle(desiredAngle - k.heading);
    // Realistic koi turning radius — wide graceful arcs, never snapping 180° in place.
    const maxTurn = 0.92 * dt;
    k.heading = wrapAngle(k.heading + Math.max(-maxTurn, Math.min(maxTurn, diff * 1.9 * dt)));

    const targetSpeed = k.speed * speedBoost;
    k.vx += (Math.cos(k.heading) * targetSpeed - k.vx) * Math.min(1, dt * 3.6);
    k.vy += (Math.sin(k.heading) * targetSpeed - k.vy) * Math.min(1, dt * 3.6);

    // Move strictly forward along smooth velocity (never shove sideways into own spine).
    k.x += k.vx * dt;
    k.y += k.vy * dt;

    k.swimPhase += dt * k.swimFreq * (0.85 + speedBoost * 0.25);

    const segLen = k.length / SEGMENTS;
    k.spine[0].x = k.x;
    k.spine[0].y = k.y;
    let prevAngle = wrapAngle(k.heading + Math.PI);

    for (let s = 1; s <= SEGMENTS; s += 1) {
      const prev = k.spine[s - 1];
      const curr = k.spine[s];
      const u = s / SEGMENTS;

      // Subtle swimming undulation weighted toward the tail peduncle.
      const wiggle = Math.sin(k.swimPhase - u * 4.2) * Math.pow(u, 1.55) * 0.09;
      let segAngle = Math.atan2(curr.y - prev.y, curr.x - prev.x) + wiggle * dt * 8;

      // Enforce anatomical stiffness per joint so the head/body can never fold or kink.
      const maxBend = s <= 4 ? 0.085 : s <= 10 ? 0.13 : 0.19;
      const bend = wrapAngle(segAngle - prevAngle);
      segAngle = wrapAngle(prevAngle + Math.max(-maxBend, Math.min(maxBend, bend)));

      curr.x = prev.x + Math.cos(segAngle) * segLen;
      curr.y = prev.y + Math.sin(segAngle) * segLen;
      prevAngle = segAngle;
    }
  }
}

function sampleSpine(
  px: number,
  py: number,
  spine: SpinePoint[],
  maxW: number,
  t: number,
  koi: SimKoi,
  shOffX = 0,
  shOffY = 0,
): { dist: number; u: number; signedLat: number; halfW: number; isFin: boolean; isTail: boolean } | null {
  let bestD2 = Infinity;
  let bestU = 0;
  let bestLat = 0;

  for (let i = 0; i < spine.length - 1; i += 1) {
    const a = spine[i];
    const b = spine[i + 1];
    const ax = a.x + shOffX;
    const ay = a.y + shOffY;
    const bx = b.x + shOffX;
    const by = b.y + shOffY;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby || 1;
    const segT = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
    const projX = ax + abx * segT;
    const projY = ay + aby * segT;
    const dx = px - projX;
    const dy = py - projY;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestU = (i + segT) / (spine.length - 1);
      const cross = abx * dy - aby * dx;
      bestLat = Math.sqrt(d2) * (cross >= 0 ? 1 : -1);
    }
  }

  const absLat = Math.abs(bestLat);
  const halfW = koiHalfWidth(bestU, maxW);
  if (absLat <= halfW) {
    // Clean forked crescent tail notch instead of drawing a gray halo inside it.
    if (bestU > 0.88 && absLat < ((bestU - 0.88) / 0.12) * halfW * 0.46) {
      return null;
    }
    return { dist: absLat - halfW, u: bestU, signedLat: bestLat, halfW, isFin: false, isTail: bestU > 0.74 };
  }

  if (bestU > 0.19 && bestU < 0.36) {
    const finU = (bestU - 0.19) / 0.17;
    const flutter = Math.sin(t * koi.swimFreq * 1.15 + koi.seed) * 2.2;
    const reach = halfW + Math.sin(finU * Math.PI) * (maxW * 0.68 + flutter);
    if (absLat <= reach) {
      return { dist: 0, u: bestU, signedLat: bestLat, halfW, isFin: true, isTail: false };
    }
  }

  const edgeDist = absLat - halfW;
  if (bestU > 0.01 && bestU < 0.99 && edgeDist > 0 && edgeDist < maxW * 0.48) {
    return { dist: edgeDist, u: bestU, signedLat: bestLat, halfW, isFin: false, isTail: bestU > 0.74 };
  }

  return null;
}

function getKoiBounds(spine: SpinePoint[], pad: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < spine.length; i += 1) {
    const p = spine[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
}

function drawRiverStones(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cell: number,
  tile: number,
  scale: number,
  isLight: boolean,
  compact: boolean,
): void {
  const stones = compact ? RIVER_STONES.slice(0, 3) : RIVER_STONES;
  for (const st of stones) {
    const cx = st.nx * width;
    const cy = st.ny * height;
    const rx = st.rx * scale;
    const ry = st.ry * scale;
    const cosA = Math.cos(-st.angle);
    const sinA = Math.sin(-st.angle);
    const bound = Math.max(rx, ry) + cell;
    const minGx = Math.max(0, Math.floor((cx - bound) / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + bound) / cell));
    const minGy = Math.max(0, Math.floor((cy - bound) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((cy + bound) / cell));

    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const dx = px - cx;
        const dy = py - cy;
        const lx = dx * cosA - dy * sinA;
        const ly = dx * sinA + dy * cosA;
        const d = Math.hypot(lx / Math.max(rx, 1), ly / Math.max(ry, 1));
        if (d > 1) continue;
        const shade = (1 - d * d) * (0.65 + st.tone * 0.35);
        const alpha = (isLight ? 0.16 : 0.24) * shade;
        ctx.fillStyle = isLight
          ? `rgba(74, 86, 102, ${alpha.toFixed(3)})`
          : `rgba(72, 82, 96, ${alpha.toFixed(3)})`;
        ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
      }
    }
  }
}

function drawWaterCaustics(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  if (compact) return;
  for (let i = 0; i < 6; i += 1) {
    const cx = ((0.14 + i * 0.15) + Math.sin(t * 0.24 + i * 1.9) * 0.06) * width;
    const cy = ((0.22 + (i % 2) * 0.44) + Math.cos(t * 0.19 + i * 2.3) * 0.08) * height;
    const r = 135 + Math.sin(t * 0.35 + i) * 32;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    if (isLight) {
      g.addColorStop(0, "rgba(72, 168, 162, 0.065)");
      g.addColorStop(1, "transparent");
    } else {
      g.addColorStop(0, "rgba(68, 142, 148, 0.07)");
      g.addColorStop(1, "transparent");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLilyPads(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cell: number,
  tile: number,
  scale: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const pads = compact ? LILY_PADS.slice(0, 2) : LILY_PADS;
  const padDark = isLight ? PAD_DARK_LIGHT : PAD_DARK_DARK;
  const padBright = isLight ? PAD_BRIGHT_LIGHT : PAD_BRIGHT_DARK;
  const padVein = isLight ? PAD_VEIN_LIGHT : PAD_VEIN_DARK;

  for (const pad of pads) {
    const swayX = Math.sin(t * 0.34 + pad.phase) * (compact ? 3 : 8);
    const swayY = Math.cos(t * 0.28 + pad.phase) * (compact ? 2 : 6);
    const cx = pad.nx * width + swayX;
    const cy = pad.ny * height + swayY;
    const R = pad.radius * scale;
    const bound = R + cell * 2;

    const minGx = Math.max(0, Math.floor((cx - bound) / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((cx + bound) / cell));
    const minGy = Math.max(0, Math.floor((cy - bound) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((cy + bound) / cell));

    ctx.fillStyle = isLight ? "rgba(18, 30, 26, 0.09)" : "rgba(0, 0, 0, 0.4)";
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const dx = px - (cx + (compact ? 3 : 7));
        const dy = py - (cy + (compact ? 4 : 9));
        const dist = Math.hypot(dx, dy);
        if (dist > R) continue;
        const a = Math.atan2(dy, dx);
        const diff = Math.abs(wrapAngle(a - pad.notchAngle - Math.sin(t * 0.14 + pad.phase) * 0.12));
        if (diff < 0.24) continue;
        ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
      }
    }

    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > R) continue;
        const a = Math.atan2(dy, dx);
        const diff = Math.abs(wrapAngle(a - pad.notchAngle - Math.sin(t * 0.14 + pad.phase) * 0.12));
        if (diff < 0.24) continue;

        const rNorm = dist / R;
        const vein = Math.abs(Math.sin(a * 5)) < 0.12 ? 0.58 : 0;
        const rim = rNorm > 0.88 ? 0.22 : 0;
        let col = mixRgb(padDark, padBright, (1 - rNorm) * 0.65 + rim);
        if (vein > 0 && rNorm > 0.15) col = mixRgb(col, padVein, vein * 0.55);
        const alpha = (isLight ? 0.72 : 0.76) * (0.72 + (1 - rNorm) * 0.28);
        ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(2)})`;
        ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
      }
    }

    if (pad.lotus) {
      const br = R * 0.48;
      const outer = pad.lotus === "sakura" ? LOTUS_SAKURA_OUTER : LOTUS_IVORY_OUTER;
      const inner = pad.lotus === "sakura" ? LOTUS_SAKURA_INNER : LOTUS_IVORY_INNER;
      for (let gy = minGy; gy <= maxGy; gy += 1) {
        const py = gy * cell + cell * 0.5;
        for (let gx = minGx; gx <= maxGx; gx += 1) {
          const px = gx * cell + cell * 0.5;
          const dx = px - cx;
          const dy = py - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > br * 1.1) continue;
          const a = Math.atan2(dy, dx) - t * 0.05 - pad.phase;
          const lobe = 0.5 + 0.5 * Math.cos(a * 6);
          const edge = br * (0.58 + 0.48 * Math.pow(lobe, 0.7));
          if (dist > edge) continue;

          let col = LOTUS_CORE;
          if (dist > br * 0.28) {
            col = mixRgb(inner, outer, Math.min(1, (dist - br * 0.28) / Math.max(edge - br * 0.28, 1)));
          }
          ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(isLight ? 0.9 : 0.94).toFixed(2)})`;
          ctx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
        }
      }
    }
  }
}

function drawDriftingPetals(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isLight: boolean,
  compact: boolean,
): void {
  const count = compact ? 4 : 14;
  for (let i = 0; i < count; i += 1) {
    const x = (((hash2d(i, 3.1) + t * (0.008 + hash2d(i, 8.2) * 0.01)) % 1) + 1) % 1 * width;
    const y = (hash2d(i, 5.7) + Math.sin(t * 0.35 + i * 1.7) * 0.03) * height;
    const col = i % 2 === 0 ? LOTUS_SAKURA_INNER : LOTUS_IVORY_INNER;
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${(isLight ? 0.54 : 0.48).toFixed(2)})`;
    ctx.fillRect(x - 2, y - 1.5, compact ? 2.5 : 4, compact ? 2 : 3);
  }
}

/**
 * High-resolution mosaic koi pond with glassmorphic underwater optical blur,
 * spine-aware fish-to-fish collision avoidance, 5 distinct koi varieties,
 * click-to-feed pellets, ASCII tick ripples, river stones, lily pads & blossoms.
 */
export function renderKoiPondScene(state: SceneFrameState): void {
  const { ctx, width, height, t, isLight, compact, ripples } = state;
  // Higher resolution (smaller mosaic particles — ~2.8x more tiles per koi!)
  const cell = compact ? 4.2 : 6;
  const tile = compact ? 3.5 : 5;
  const scale = compact ? 0.42 : Math.min(1.12, Math.max(0.76, width / 1400));

  let sim = SIM_CACHE.get(ctx);
  if (!sim || Math.abs(sim.width - width) > 40 || Math.abs(sim.height - height) > 40 || sim.compact !== compact) {
    const offCanvas = document.createElement("canvas");
    const offCtx = offCanvas.getContext("2d") ?? ctx;
    sim = {
      width,
      height,
      compact,
      lastT: t - 0.016,
      lastRippleCount: ripples.length,
      koi: createKoiSchool(width, height, compact),
      pellets: [],
      offCanvas,
      offCtx,
    };
    for (let w = 0; w < 24; w += 1) {
      stepSimulation(sim, { ...state, t: t - (24 - w) * 0.032 });
    }
    sim.lastT = t;
    SIM_CACHE.set(ctx, sim);
  } else {
    stepSimulation(sim, state);
  }

  // Size offscreen underwater buffer cleanly (matches logical pixels for fast blur)
  const ow = Math.max(1, Math.floor(width));
  const oh = Math.max(1, Math.floor(height));
  if (sim.offCanvas.width !== ow || sim.offCanvas.height !== oh) {
    sim.offCanvas.width = ow;
    sim.offCanvas.height = oh;
  }

  const uCtx = sim.offCtx;
  uCtx.clearRect(0, 0, ow, oh);

  // Submerged Layer A: deep stones, water caustics & offset fish shadows
  drawRiverStones(uCtx, width, height, cell, tile, scale, isLight, compact);
  drawWaterCaustics(uCtx, width, height, t, isLight, compact);

  const shX = compact ? 5 : 12;
  const shY = compact ? 6 : 16;
  uCtx.fillStyle = isLight ? "rgba(18, 22, 32, 0.1)" : "rgba(0, 0, 0, 0.5)";
  for (const koi of sim.koi) {
    const b = getKoiBounds(koi.spine, koi.width * 1.6);
    const minGx = Math.max(0, Math.floor((b.minX + shX) / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil((b.maxX + shX) / cell));
    const minGy = Math.max(0, Math.floor((b.minY + shY) / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((b.maxY + shY) / cell));
    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const hit = sampleSpine(px, py, koi.spine, koi.width, t, koi, shX, shY);
        if (hit && hit.dist <= 0) {
          uCtx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
        }
      }
    }
  }

  // Submerged Layer B: high-resolution multi-color koi bodies
  for (const koi of sim.koi) {
    const pal = VARIETIES[koi.variety];
    const haloRange = koi.width * 0.48;
    const b = getKoiBounds(koi.spine, koi.width * 2.0);
    const minGx = Math.max(0, Math.floor(b.minX / cell));
    const maxGx = Math.min(Math.ceil(width / cell), Math.ceil(b.maxX / cell));
    const minGy = Math.max(0, Math.floor(b.minY / cell));
    const maxGy = Math.min(Math.ceil(height / cell), Math.ceil((b.maxY) / cell));

    for (let gy = minGy; gy <= maxGy; gy += 1) {
      const py = gy * cell + cell * 0.5;
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        const px = gx * cell + cell * 0.5;
        const hit = sampleSpine(px, py, koi.spine, koi.width, t, koi);
        if (!hit) continue;

        const { dist, u, signedLat, halfW, isFin, isTail } = hit;
        const absLat = Math.abs(signedLat);

        if (dist > 0) {
          const halo = Math.max(0, 1 - dist / Math.max(haloRange, 1));
          const ha = halo * halo * (isLight ? 0.14 : 0.24);
          if (ha < 0.025) continue;
          uCtx.fillStyle = isLight
            ? `rgba(82, 90, 106, ${ha.toFixed(3)})`
            : `rgba(118, 122, 132, ${ha.toFixed(3)})`;
          uCtx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
          continue;
        }

        if (isFin || (isTail && u > 0.78)) {
          const fade = Math.max(0.18, 1 - Math.max(0, u - 0.72) * 2.1);
          const alpha = (isLight ? 0.38 : 0.48) * fade;
          uCtx.fillStyle = `rgba(${pal.fin.r},${pal.fin.g},${pal.fin.b},${alpha.toFixed(2)})`;
          uCtx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
          continue;
        }

        const radial = 1 - Math.pow(absLat / Math.max(halfW, 1), 1.85) * 0.45;
        const p1 = Math.sin(u * 10.6 + koi.seed) * Math.cos((signedLat / Math.max(halfW, 1)) * 2.4 + koi.seed * 0.4);
        const p2 = Math.cos(u * 16.0 - koi.seed * 1.3) * Math.sin((signedLat / Math.max(halfW, 1)) * 2.9);

        let col = mixRgb(pal.baseShade, pal.base, Math.min(1, radial * 1.12));
        if (p1 > 0.14) {
          col = mixRgb(pal.patchADeep, pal.patchA, Math.min(1, radial * 1.08));
        } else if (p2 > 0.6 && u > 0.16 && u < 0.72) {
          col = pal.patchB;
        }

        if (u > 0.05 && u < 0.12 && absLat > halfW * 0.5 && absLat < halfW * 0.84) {
          col = { r: 20, g: 22, b: 28 };
        }

        const grain = (hash2d(gx, gy) - 0.5) * 14;
        const r = Math.max(0, Math.min(255, Math.round(col.r + grain)));
        const g = Math.max(0, Math.min(255, Math.round(col.g + grain)));
        const bCol = Math.max(0, Math.min(255, Math.round(col.b + grain)));
        const alpha = Math.min(0.96, (isLight ? 0.86 : 0.94) * (0.58 + radial * 0.44));

        uCtx.fillStyle = `rgba(${r},${g},${bCol},${alpha.toFixed(2)})`;
        uCtx.fillRect(px - tile * 0.5, py - tile * 0.5, tile, tile);
      }
    }
  }

  // Composite underwater scene WITH a genuine glassmorphic soft-blur pass!
  ctx.save();
  ctx.filter = compact ? "blur(1.2px)" : "blur(2.2px)";
  ctx.globalAlpha = isLight ? 0.55 : 0.58;
  ctx.drawImage(sim.offCanvas, 0, 0, width, height);
  ctx.restore();

  // Sharp crisp upper detail pass so mosaic micro-tiles remain tactile through the water-glass
  ctx.save();
  ctx.globalAlpha = isLight ? 0.72 : 0.78;
  ctx.drawImage(sim.offCanvas, 0, 0, width, height);
  ctx.restore();

  // Subtle frosted glass water sheen veil floating over the submerged layer
  ctx.fillStyle = isLight ? "rgba(244, 248, 255, 0.08)" : "rgba(18, 26, 36, 0.09)";
  ctx.fillRect(0, 0, width, height);

  // Surface Layer: crisp micro-particles, food pellets, ASCII ripples, lily pads & petals
  drawVerticalParticles(ctx, width, height, t, isLight, compact);

  for (const p of sim.pellets) {
    const pulse = 0.78 + 0.22 * Math.sin(t * 5 + p.bornAt);
    ctx.fillStyle = `rgba(232, 92, 52, ${(pulse * 0.92).toFixed(2)})`;
    ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
  }

  drawAsciiRipples(ctx, ripples, t, isLight);
  drawLilyPads(ctx, width, height, cell, tile, scale, t, isLight, compact);
  drawDriftingPetals(ctx, width, height, t, isLight, compact);
}
