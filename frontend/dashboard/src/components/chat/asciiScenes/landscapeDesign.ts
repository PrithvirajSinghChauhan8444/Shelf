import { hash2d, mixRgb, type Rgb } from "./asciiSceneTypes";

export interface LandscapePalette {
  farPeak: Rgb;
  farPeakLit: Rgb;
  farSnow: Rgb;
  peakShadow: Rgb;
  peakMid: Rgb;
  peakLit: Rgb;
  snow: Rgb;
  snowShade: Rgb;
  shore: Rgb;
  pine: Rgb;
  pineRim: Rgb;
  lakeDeep: Rgb;
  lakeMid: Rgb;
  lakeGlint: Rgb;
  boat: Rgb;
  boatDark: Rgb;
  lantern: Rgb;
  figure: Rgb;
  mist: Rgb;
  bird: Rgb;
}

export const DARK_LANDSCAPE: LandscapePalette = {
  farPeak: { r: 58, g: 78, b: 124 },
  farPeakLit: { r: 112, g: 134, b: 184 },
  farSnow: { r: 196, g: 212, b: 236 },
  peakShadow: { r: 24, g: 34, b: 66 },
  peakMid: { r: 48, g: 64, b: 106 },
  peakLit: { r: 164, g: 122, b: 132 },
  snow: { r: 238, g: 244, b: 252 },
  snowShade: { r: 146, g: 170, b: 204 },
  shore: { r: 18, g: 46, b: 44 },
  pine: { r: 16, g: 54, b: 46 },
  pineRim: { r: 88, g: 154, b: 116 },
  lakeDeep: { r: 12, g: 30, b: 46 },
  lakeMid: { r: 28, g: 64, b: 84 },
  lakeGlint: { r: 188, g: 220, b: 236 },
  boat: { r: 132, g: 82, b: 46 },
  boatDark: { r: 66, g: 38, b: 22 },
  lantern: { r: 255, g: 214, b: 124 },
  figure: { r: 26, g: 32, b: 46 },
  mist: { r: 162, g: 186, b: 210 },
  bird: { r: 38, g: 46, b: 62 },
};

export const LIGHT_LANDSCAPE: LandscapePalette = {
  farPeak: { r: 124, g: 148, b: 182 },
  farPeakLit: { r: 178, g: 196, b: 220 },
  farSnow: { r: 236, g: 240, b: 246 },
  peakShadow: { r: 78, g: 98, b: 136 },
  peakMid: { r: 118, g: 138, b: 168 },
  peakLit: { r: 186, g: 140, b: 126 },
  snow: { r: 244, g: 246, b: 250 },
  snowShade: { r: 162, g: 180, b: 204 },
  shore: { r: 44, g: 82, b: 68 },
  pine: { r: 34, g: 82, b: 62 },
  pineRim: { r: 102, g: 148, b: 114 },
  lakeDeep: { r: 70, g: 110, b: 132 },
  lakeMid: { r: 110, g: 152, b: 168 },
  lakeGlint: { r: 240, g: 246, b: 250 },
  boat: { r: 102, g: 62, b: 34 },
  boatDark: { r: 56, g: 34, b: 18 },
  lantern: { r: 196, g: 132, b: 34 },
  figure: { r: 42, g: 48, b: 64 },
  mist: { r: 152, g: 172, b: 186 },
  bird: { r: 70, g: 80, b: 100 },
};

export interface PeakSpec {
  nx: number;
  apexNy: number;
  halfW: number;
  ridgeOffset: number;
  snowLine: number;
  seed: number;
}

export const FAR_PEAKS: PeakSpec[] = [
  { nx: 0.08, apexNy: 0.34, halfW: 0.16, ridgeOffset: -0.15, snowLine: 0.43, seed: 1.1 },
  { nx: 0.27, apexNy: 0.3, halfW: 0.19, ridgeOffset: 0.1, snowLine: 0.4, seed: 2.6 },
  { nx: 0.56, apexNy: 0.35, halfW: 0.2, ridgeOffset: -0.2, snowLine: 0.44, seed: 4.2 },
  { nx: 0.74, apexNy: 0.3, halfW: 0.18, ridgeOffset: 0.12, snowLine: 0.39, seed: 5.5 },
  { nx: 0.94, apexNy: 0.36, halfW: 0.16, ridgeOffset: -0.1, snowLine: 0.45, seed: 7.1 },
];

export const MAIN_PEAKS: PeakSpec[] = [
  { nx: 0.17, apexNy: 0.18, halfW: 0.22, ridgeOffset: -0.26, snowLine: 0.31, seed: 1.8 },
  { nx: 0.5, apexNy: 0.12, halfW: 0.27, ridgeOffset: 0.18, snowLine: 0.27, seed: 3.4 },
  { nx: 0.81, apexNy: 0.24, halfW: 0.2, ridgeOffset: -0.18, snowLine: 0.36, seed: 6.3 },
];

export const SHORE_PINES = [0.05, 0.1, 0.31, 0.37, 0.43, 0.6, 0.66, 0.72, 0.88, 0.93, 0.98];
export const HORIZON_NY = 0.67;

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function peakColor(
  peak: PeakSpec,
  nx: number,
  ny: number,
  pal: LandscapePalette,
  isFar: boolean,
): { col: Rgb; alpha: number } | null {
  const baseNy = HORIZON_NY;
  if (ny < peak.apexNy || ny > baseNy) return null;
  const t = (ny - peak.apexNy) / (baseNy - peak.apexNy);
  const halfAt = peak.halfW * Math.pow(t, 0.9);
  const local = nx - peak.nx;
  if (Math.abs(local) > halfAt) return null;
  const v = local / Math.max(halfAt, 0.0001);
  const ridge = peak.ridgeOffset;
  const ridgeMid = ridge + 0.32;
  let face: "lit" | "mid" | "shadow" = "shadow";
  if (v < ridge) face = "lit";
  else if (v < ridgeMid) face = "mid";

  const snowEdge = peak.snowLine + Math.sin(v * 8 + peak.seed) * 0.018 + Math.cos(v * 17 + peak.seed * 2) * 0.01;
  const snowy = ny < snowEdge;
  const grain = (hash2d(Math.round(nx * 600), Math.round(ny * 600)) - 0.5) * 0.16;

  if (snowy) {
    if (isFar) return { col: mixRgb(pal.farSnow, pal.farPeakLit, face === "shadow" ? 0.28 : 0.08), alpha: 0.5 };
    let col = face === "shadow" ? pal.snowShade : pal.snow;
    if (face === "mid") col = mixRgb(pal.snow, pal.snowShade, 0.38);
    return { col: mixRgb(col, pal.peakMid, clamp01(t * 0.25 + grain * 0.4)), alpha: 0.92 };
  }

  if (isFar) {
    const mixT = clamp01((face === "lit" ? 0.74 : face === "mid" ? 0.4 : 0.16) + (1 - t) * 0.14 + grain);
    return { col: mixRgb(pal.farPeak, pal.farPeakLit, mixT), alpha: 0.62 };
  }

  const heightTone = 1 - t;
  if (face === "lit") {
    const col = mixRgb(pal.peakMid, pal.peakLit, clamp01(0.42 + heightTone * 0.58 + grain));
    return { col, alpha: 0.9 };
  }
  if (face === "mid") {
    const col = mixRgb(pal.peakShadow, pal.peakMid, clamp01(0.36 + heightTone * 0.5 + grain));
    return { col, alpha: 0.9 };
  }
  const col = mixRgb(pal.peakShadow, pal.peakMid, clamp01(0.12 + (1 - Math.abs(v)) * 0.28 + grain * 0.5));
  return { col, alpha: 0.9 };
}

export function sampleReflection(
  nx: number,
  mirroredNy: number,
  pal: LandscapePalette,
): { col: Rgb; alpha: number } | null {
  let hit: { col: Rgb; alpha: number } | null = null;
  for (const peak of FAR_PEAKS) {
    const sample = peakColor(peak, nx, mirroredNy, pal, true);
    if (sample) hit = sample;
  }
  for (const peak of MAIN_PEAKS) {
    const sample = peakColor(peak, nx, mirroredNy, pal, false);
    if (sample) hit = sample;
  }
  return hit;
}

