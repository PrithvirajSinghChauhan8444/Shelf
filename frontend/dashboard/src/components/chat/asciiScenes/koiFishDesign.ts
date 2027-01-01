import { mixRgb, type Rgb } from "./asciiSceneTypes";

export interface SpinePoint {
  x: number;
  y: number;
}

export type KoiVariety = "kohaku" | "yamabuki" | "asagi" | "sakura" | "utsuri";

type KoiPattern = "patch" | "metallic" | "asagi" | "blossom" | "sumi";

export interface VarietyPalette {
  base: Rgb;
  baseShade: Rgb;
  patchA: Rgb;
  patchADeep: Rgb;
  patchB: Rgb;
  fin: Rgb;
  accent: Rgb;
  pattern: KoiPattern;
}

export const VARIETIES: Record<KoiVariety, VarietyPalette> = {
  // Classic vermilion & pearl white Kohaku
  kohaku: {
    base: { r: 242, g: 244, b: 248 },
    baseShade: { r: 168, g: 174, b: 186 },
    patchA: { r: 234, g: 94, b: 36 },
    patchADeep: { r: 186, g: 62, b: 20 },
    patchB: { r: 234, g: 94, b: 36 },
    fin: { r: 214, g: 218, b: 226 },
    accent: { r: 238, g: 132, b: 78 },
    pattern: "patch",
  },
  // Molten gold & warm honey Yamabuki Ogon
  yamabuki: {
    base: { r: 244, g: 192, b: 56 },
    baseShade: { r: 186, g: 122, b: 22 },
    patchA: { r: 254, g: 232, b: 138 },
    patchADeep: { r: 216, g: 148, b: 32 },
    patchB: { r: 172, g: 94, b: 18 },
    fin: { r: 248, g: 224, b: 152 },
    accent: { r: 255, g: 214, b: 112 },
    pattern: "metallic",
  },
  // Cool cobalt-blue back, silver flanks & warm vermilion cheeks
  asagi: {
    base: { r: 224, g: 234, b: 248 },
    baseShade: { r: 120, g: 142, b: 178 },
    patchA: { r: 66, g: 130, b: 232 },
    patchADeep: { r: 30, g: 70, b: 164 },
    patchB: { r: 20, g: 38, b: 78 },
    fin: { r: 170, g: 204, b: 246 },
    accent: { r: 226, g: 106, b: 62 },
    pattern: "asagi",
  },
  // Soft blossom rose & ivory Sakura Koi
  sakura: {
    base: { r: 246, g: 238, b: 242 },
    baseShade: { r: 186, g: 162, b: 176 },
    patchA: { r: 236, g: 112, b: 156 },
    patchADeep: { r: 190, g: 68, b: 112 },
    patchB: { r: 164, g: 62, b: 102 },
    fin: { r: 248, g: 204, b: 222 },
    accent: { r: 250, g: 176, b: 204 },
    pattern: "blossom",
  },
  // Crisp pearl & deep charcoal-sumi Shiro Utsuri
  utsuri: {
    base: { r: 234, g: 238, b: 244 },
    baseShade: { r: 152, g: 158, b: 170 },
    patchA: { r: 34, g: 38, b: 46 },
    patchADeep: { r: 18, g: 20, b: 26 },
    patchB: { r: 58, g: 116, b: 104 },
    fin: { r: 188, g: 196, b: 208 },
    accent: { r: 74, g: 132, b: 120 },
    pattern: "sumi",
  },
};

export const KOI_SEGMENTS = 16;

export interface KoiSampleSubject {
  spine: SpinePoint[];
  width: number;
  swimFreq: number;
  seed: number;
}

export type KoiPart = "edge" | "body" | "pectoral" | "pelvic" | "tail";

export interface KoiHit {
  /** Signed distance to the outer edge: negative inside, positive in the halo. */
  dist: number;
  u: number;
  signedLat: number;
  halfW: number;
  part: KoiPart;
}

export interface KoiTone {
  color: Rgb;
  alpha: number;
}

const BODY_END = 0.82;
const TAIL_START = 0.8;
const PECTORAL_START = 0.205;
const PECTORAL_END = 0.385;
const PELVIC_START = 0.5;
const PELVIC_END = 0.615;

const EYE_DARK: Rgb = { r: 16, g: 18, b: 24 };
const EYE_GLINT: Rgb = { r: 250, g: 248, b: 242 };

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const k = clamp01((value - edge0) / Math.max(edge1 - edge0, 0.0001));
  return k * k * (3 - 2 * k);
}

/**
 * Top-down koi body profile from snout (u=0) to tail peduncle (u=1):
 * rounded head, broad shoulders, long tapered trunk, slim peduncle.
 */
export function koiHalfWidth(u: number, maxW: number): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.14) {
    return maxW * 0.68 * Math.pow(Math.sin((u / 0.14) * Math.PI * 0.5), 0.72);
  }
  if (u < 0.3) {
    return maxW * (0.68 + 0.32 * smoothstep(0.14, 0.3, u));
  }
  const k = clamp01((u - 0.3) / (BODY_END - 0.3));
  return maxW * (1 - 0.78 * Math.pow(k, 1.35));
}

function koiTailHalfWidth(u: number, maxW: number): number {
  if (u < TAIL_START) return 0;
  const k = clamp01((u - TAIL_START) / (1 - TAIL_START));
  const spread = Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5);
  return maxW * (0.2 + 0.7 * Math.pow(spread, 0.82));
}

function koiTailNotch(u: number, maxW: number): number {
  if (u < 0.845) return 0;
  const k = clamp01((u - 0.845) / 0.155);
  return maxW * 0.34 * Math.pow(k, 1.65);
}

function finEnvelope(k: number): number {
  const rise = 0.72;
  const fall = 0.62;
  const raw = Math.pow(k, rise) * Math.pow(1 - k, fall);
  const peakK = rise / (rise + fall);
  const peak = Math.pow(peakK, rise) * Math.pow(1 - peakK, fall);
  return raw / peak;
}

function pectoralReach(
  u: number,
  bodyHalfW: number,
  maxW: number,
  koi: KoiSampleSubject,
  t: number,
  side: number,
): number {
  if (u < PECTORAL_START || u > PECTORAL_END) return 0;
  const k = (u - PECTORAL_START) / (PECTORAL_END - PECTORAL_START);
  const envelope = finEnvelope(k);
  const flutter =
    Math.sin(t * koi.swimFreq * 1.2 + koi.seed + side * 0.75) * 0.05 * envelope;
  return bodyHalfW + maxW * Math.max(0, envelope * 0.58 + flutter);
}

function pelvicReach(
  u: number,
  bodyHalfW: number,
  maxW: number,
  koi: KoiSampleSubject,
  t: number,
  side: number,
): number {
  if (u < PELVIC_START || u > PELVIC_END) return 0;
  const k = (u - PELVIC_START) / (PELVIC_END - PELVIC_START);
  const envelope = finEnvelope(k);
  const flutter =
    Math.sin(t * koi.swimFreq * 1.05 + koi.seed * 1.4 + side * 0.6) * 0.03 * envelope;
  return bodyHalfW + maxW * Math.max(0, envelope * 0.27 + flutter);
}

function resolveNearestSpinePoint(
  px: number,
  py: number,
  spine: SpinePoint[],
  shOffX: number,
  shOffY: number,
): { u: number; lat: number } | null {
  let bestD2 = Infinity;
  let bestU = 0;
  let bestLat = 0;
  let bestSegment = -1;
  let bestRawT = 0;

  for (let i = 0; i < spine.length - 1; i += 1) {
    const a = spine[i];
    const b = spine[i + 1];
    const ax = a.x + shOffX;
    const ay = a.y + shOffY;
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len2 = abx * abx + aby * aby || 1;
    const rawT = ((px - ax) * abx + (py - ay) * aby) / len2;
    const segT = Math.max(0, Math.min(1, rawT));
    const dx = px - (ax + abx * segT);
    const dy = py - (ay + aby * segT);
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestU = (i + segT) / (spine.length - 1);
      const cross = abx * dy - aby * dx;
      bestLat = Math.sqrt(d2) * (cross >= 0 ? 1 : -1);
      bestSegment = i;
      bestRawT = rawT;
    }
  }

  if (bestD2 === Infinity) return null;

  // Behind the tail tip, clamp-free projection along the last segment gives a
  // true axial coordinate (u > 1) so the forked fin stays an open crescent
  // instead of folding into a closed ring around the spine endpoint.
  if (bestSegment === spine.length - 2 && bestRawT > 1) {
    const a = spine[bestSegment];
    const b = spine[bestSegment + 1];
    const ax = a.x + shOffX;
    const ay = a.y + shOffY;
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len = Math.hypot(abx, aby) || 1;
    const rawT = ((px - ax) * abx + (py - ay) * aby) / (len * len);
    const dx = px - (ax + abx * rawT);
    const dy = py - (ay + aby * rawT);
    bestU = (bestSegment + rawT) / (spine.length - 1);
    bestLat = (abx * dy - aby * dx) / len;
  }

  return { u: bestU, lat: bestLat };
}

/**
 * Samples body, paired pectoral/pelvic fins, forked caudal fin and soft halo
 * around a koi spine so tiles form identifiable fish anatomy at mosaic scale.
 */
export function sampleKoiHit(
  px: number,
  py: number,
  koi: KoiSampleSubject,
  t: number,
  shOffX = 0,
  shOffY = 0,
): KoiHit | null {
  const sample = resolveNearestSpinePoint(px, py, koi.spine, shOffX, shOffY);
  if (!sample) return null;

  const { u, lat } = sample;
  const absLat = Math.abs(lat);
  const maxW = koi.width;
  const bodyHalfW = koiHalfWidth(u, maxW);
  const side = lat >= 0 ? 1 : -1;

  if (u < BODY_END && absLat <= bodyHalfW) {
    return { dist: absLat - bodyHalfW, u, signedLat: lat, halfW: bodyHalfW, part: "body" };
  }

  if (u >= TAIL_START && u <= 1.002) {
    const tailHalfW = koiTailHalfWidth(u, maxW);
    const notch = koiTailNotch(u, maxW);
    if (absLat <= tailHalfW && absLat >= notch) {
      const dist = -Math.max(0.01, Math.min(tailHalfW - absLat, absLat - notch));
      return { dist, u, signedLat: lat, halfW: tailHalfW, part: "tail" };
    }
  }

  const pectoral = pectoralReach(u, bodyHalfW, maxW, koi, t, side);
  if (pectoral > 0 && absLat <= pectoral) {
    return { dist: absLat - pectoral, u, signedLat: lat, halfW: pectoral, part: "pectoral" };
  }

  const pelvic = pelvicReach(u, bodyHalfW, maxW, koi, t, side);
  if (pelvic > 0 && absLat <= pelvic) {
    return { dist: absLat - pelvic, u, signedLat: lat, halfW: pelvic, part: "pelvic" };
  }

  const edgeDist = absLat - bodyHalfW;
  if (u > 0.01 && u < BODY_END && edgeDist > 0 && edgeDist < maxW * 0.48) {
    return { dist: edgeDist, u, signedLat: lat, halfW: bodyHalfW, part: "edge" };
  }

  return null;
}

function blobField(u: number, v: number, seed: number): number {
  return (
    Math.sin(u * 8.6 + seed * 1.7 + Math.sin(v * 2.4 + seed * 0.7) * 0.85) +
    0.62 * Math.cos(u * 12.4 - seed * 0.9 + v * 2.1) +
    0.28 * Math.sin(v * 4.2 + seed * 2.3)
  );
}

function applyPatchPattern(base: Rgb, pal: VarietyPalette, u: number, v: number, seed: number): Rgb {
  const field = blobField(u, v, seed);
  if (field <= 0.36) return base;
  const k = smoothstep(0.36, 0.62, field);
  return mixRgb(base, mixRgb(pal.patchADeep, pal.patchA, k), 0.96);
}

function applyBlossomPattern(base: Rgb, pal: VarietyPalette, u: number, v: number, seed: number, radial: number): Rgb {
  const field = blobField(u * 0.94, v, seed + 1.3);
  if (field <= 0.18) return base;
  const k = smoothstep(0.18, 0.58, field);
  return mixRgb(base, mixRgb(pal.patchADeep, pal.patchA, 0.2 + radial * 0.8), 0.82 * k);
}

function applySumiPattern(base: Rgb, pal: VarietyPalette, u: number, v: number, seed: number): Rgb {
  const field = blobField(u, v, seed);
  if (field > 0.26) return mixRgb(pal.patchADeep, pal.patchA, 0.35);
  const tealField = Math.cos(u * 10.5 + seed * 1.6 + v * 3.4) + 0.5 * Math.sin(v * 5.1 + seed);
  if (tealField > 0.95 && u > 0.16 && u < 0.62 && Math.abs(v) < 0.72) {
    return mixRgb(pal.patchB, pal.baseShade, 0.22);
  }
  return base;
}

function applyMetallicPattern(base: Rgb, pal: VarietyPalette, u: number, v: number, seed: number): Rgb {
  const dorsal = Math.pow(Math.max(0, 1 - Math.abs(v)), 1.9);
  const shimmer = Math.sin(u * 24 + seed * 2 + v * 7) * 0.12;
  return mixRgb(base, pal.patchA, clamp01(dorsal * 0.62 + shimmer));
}

function applyAsagiPattern(base: Rgb, pal: VarietyPalette, u: number, v: number, seed: number, radial: number): Rgb {
  const absV = Math.abs(v);
  const backMask = smoothstep(0.14, 0.7, 0.82 - absV);
  let color = mixRgb(base, mixRgb(pal.patchADeep, pal.patchA, 0.35 + radial * 0.65), backMask * 0.9);
  const scale = Math.sin(u * 86 + v * 5 + seed) * Math.sin(v * 13 - u * 43 + seed * 1.7);
  color = mixRgb(color, pal.base, Math.max(0, scale) * 0.12 * (1 - absV * 0.4));
  const flanks =
    smoothstep(0.58, 0.9, absV) * smoothstep(0.1, 0.22, u) * (1 - smoothstep(0.58, 0.74, u));
  return mixRgb(color, pal.accent, flanks * 0.68);
}

function applyKoiPattern(
  base: Rgb,
  pal: VarietyPalette,
  u: number,
  v: number,
  radial: number,
  seed: number,
): Rgb {
  switch (pal.pattern) {
    case "patch":
      return applyPatchPattern(base, pal, u, v, seed);
    case "blossom":
      return applyBlossomPattern(base, pal, u, v, seed, radial);
    case "sumi":
      return applySumiPattern(base, pal, u, v, seed);
    case "metallic":
      return applyMetallicPattern(base, pal, u, v, seed);
    case "asagi":
      return applyAsagiPattern(base, pal, u, v, seed, radial);
  }
}

export function resolveKoiBodyTone(
  koi: KoiSampleSubject,
  pal: VarietyPalette,
  hit: KoiHit,
  isLight: boolean,
): KoiTone {
  const v = Math.max(-1, Math.min(1, hit.signedLat / Math.max(hit.halfW, 0.001)));
  const absV = Math.abs(v);
  const radial = 1 - Math.pow(absV, 1.7);

  let color = mixRgb(pal.baseShade, pal.base, 0.32 + radial * 0.68);
  color = applyKoiPattern(color, pal, hit.u, v, radial, koi.seed);
  color = mixRgb(color, pal.baseShade, Math.pow(absV, 3.2) * 0.35);

  if (hit.u > 0.26 && hit.u < 0.7) {
    const ridge = Math.exp(-(v * v) / 0.022) * Math.sin(((hit.u - 0.26) / 0.44) * Math.PI);
    color = mixRgb(color, mixRgb(pal.fin, pal.baseShade, 0.45), ridge * 0.58);
  }

  if (hit.u > 0.058 && hit.u < 0.118 && absV > 0.52 && absV < 0.82) {
    const glint = hit.u < 0.08 && absV > 0.58 && absV < 0.7;
    color = glint ? EYE_GLINT : EYE_DARK;
  }

  if (hit.u < 0.022 && absV < 0.45) {
    color = mixRgb(color, pal.baseShade, 0.55);
  }

  const alpha = Math.min(0.96, (isLight ? 0.86 : 0.94) * (0.6 + radial * 0.42));
  return { color, alpha };
}

export function resolveKoiFinTone(
  koi: KoiSampleSubject,
  pal: VarietyPalette,
  hit: KoiHit,
  isLight: boolean,
): KoiTone {
  const v = hit.signedLat / Math.max(hit.halfW, 0.001);
  const absV = Math.min(1, Math.abs(v));
  const accentStrength = pal.pattern === "asagi" ? 0.62 : 0.18;

  if (hit.part === "tail") {
    const rays = 0.8 + 0.2 * Math.sin(v * 24 + koi.seed * 2.1 + hit.u * 6);
    const rim = Math.pow(absV, 2.2);
    let color = mixRgb(pal.baseShade, pal.fin, 0.38 + 0.36 * rays);
    color = mixRgb(color, pal.accent, rim * accentStrength);
    const rootFade = smoothstep(TAIL_START, 0.9, hit.u);
    const alpha = (isLight ? 0.4 : 0.52) * (0.82 + 0.18 * rays) * (0.74 + rootFade * 0.26);
    return { color, alpha };
  }

  const finStart = hit.part === "pectoral" ? PECTORAL_START : PELVIC_START;
  const finEnd = hit.part === "pectoral" ? PECTORAL_END : PELVIC_END;
  const k = clamp01((hit.u - finStart) / (finEnd - finStart));
  const rays = 0.82 + 0.18 * Math.sin(k * 26 + koi.seed * 2 + (hit.signedLat >= 0 ? 0 : 1.4));
  const tip = Math.pow(absV, 1.8);
  let color = mixRgb(pal.baseShade, pal.fin, 0.42 + 0.38 * rays);
  color = mixRgb(color, pal.accent, tip * accentStrength);
  const scale = hit.part === "pectoral" ? 1 : 0.82;
  const alpha = ((isLight ? 0.38 : 0.48) + 0.1 * rays + 0.08 * tip) * scale;
  return { color, alpha };
}
