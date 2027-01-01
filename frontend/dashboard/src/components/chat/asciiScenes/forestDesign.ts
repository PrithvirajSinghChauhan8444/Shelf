import type { Rgb } from "./asciiSceneTypes";

export interface ForestPalette {
  pineDeep: Rgb;
  pineMid: Rgb;
  pineLight: Rgb;
  pineRim: Rgb;
  trunk: Rgb;
  trunkLight: Rgb;
  birch: Rgb;
  birchShade: Rgb;
  birchMark: Rgb;
  canopyDeep: Rgb;
  canopyLight: Rgb;
  mist: Rgb;
  groundFar: Rgb;
  groundNear: Rgb;
  grass: Rgb;
  stag: Rgb;
  stagLight: Rgb;
  stagDark: Rgb;
  antler: Rgb;
  firefly: Rgb;
}

export const DARK_FOREST: ForestPalette = {
  pineDeep: { r: 16, g: 54, b: 46 },
  pineMid: { r: 30, g: 92, b: 74 },
  pineLight: { r: 72, g: 150, b: 112 },
  pineRim: { r: 158, g: 218, b: 172 },
  trunk: { r: 66, g: 44, b: 32 },
  trunkLight: { r: 112, g: 78, b: 52 },
  birch: { r: 232, g: 230, b: 216 },
  birchShade: { r: 144, g: 150, b: 142 },
  birchMark: { r: 42, g: 46, b: 48 },
  canopyDeep: { r: 34, g: 98, b: 68 },
  canopyLight: { r: 124, g: 184, b: 110 },
  mist: { r: 150, g: 190, b: 188 },
  groundFar: { r: 22, g: 64, b: 52 },
  groundNear: { r: 14, g: 42, b: 36 },
  grass: { r: 66, g: 132, b: 88 },
  stag: { r: 154, g: 98, b: 58 },
  stagLight: { r: 224, g: 164, b: 102 },
  stagDark: { r: 86, g: 52, b: 32 },
  antler: { r: 204, g: 180, b: 138 },
  firefly: { r: 255, g: 224, b: 132 },
};

export const LIGHT_FOREST: ForestPalette = {
  pineDeep: { r: 24, g: 78, b: 64 },
  pineMid: { r: 40, g: 112, b: 86 },
  pineLight: { r: 86, g: 156, b: 112 },
  pineRim: { r: 52, g: 118, b: 82 },
  trunk: { r: 86, g: 58, b: 38 },
  trunkLight: { r: 126, g: 88, b: 56 },
  birch: { r: 224, g: 216, b: 198 },
  birchShade: { r: 132, g: 136, b: 130 },
  birchMark: { r: 58, g: 60, b: 60 },
  canopyDeep: { r: 32, g: 96, b: 66 },
  canopyLight: { r: 104, g: 162, b: 94 },
  mist: { r: 118, g: 146, b: 144 },
  groundFar: { r: 56, g: 108, b: 80 },
  groundNear: { r: 34, g: 78, b: 58 },
  grass: { r: 34, g: 94, b: 62 },
  stag: { r: 136, g: 80, b: 44 },
  stagLight: { r: 200, g: 138, b: 82 },
  stagDark: { r: 74, g: 42, b: 24 },
  antler: { r: 108, g: 74, b: 44 },
  firefly: { r: 194, g: 136, b: 32 },
};

export interface TreeSpec {
  kind: "pine" | "birch";
  nx: number;
  ny: number;
  h: number;
  depth: number;
  phase: number;
}

export const TREES: TreeSpec[] = [
  { kind: "pine", nx: 0.08, ny: 0.73, h: 0.19, depth: 0.32, phase: 0.2 },
  { kind: "pine", nx: 0.17, ny: 0.72, h: 0.23, depth: 0.4, phase: 1.1 },
  { kind: "pine", nx: 0.36, ny: 0.74, h: 0.16, depth: 0.28, phase: 2.4 },
  { kind: "pine", nx: 0.49, ny: 0.73, h: 0.2, depth: 0.36, phase: 3.3 },
  { kind: "pine", nx: 0.61, ny: 0.74, h: 0.17, depth: 0.3, phase: 4.5 },
  { kind: "pine", nx: 0.72, ny: 0.73, h: 0.24, depth: 0.42, phase: 5.2 },
  { kind: "pine", nx: 0.88, ny: 0.74, h: 0.2, depth: 0.34, phase: 0.9 },
  { kind: "birch", nx: 0.29, ny: 0.79, h: 0.24, depth: 0.58, phase: 1.7 },
  { kind: "birch", nx: 0.68, ny: 0.8, h: 0.27, depth: 0.62, phase: 3.9 },
  { kind: "pine", nx: 0.04, ny: 0.83, h: 0.43, depth: 0.86, phase: 2.1 },
  { kind: "pine", nx: 0.14, ny: 0.81, h: 0.32, depth: 0.7, phase: 4.1 },
  { kind: "pine", nx: 0.94, ny: 0.84, h: 0.46, depth: 0.92, phase: 1.3 },
  { kind: "pine", nx: 0.86, ny: 0.81, h: 0.3, depth: 0.66, phase: 3.1 },
  { kind: "birch", nx: 0.23, ny: 0.82, h: 0.3, depth: 0.74, phase: 5.5 },
];

export const STAG = { nx: 0.82, ny: 0.87, size: 0.215 };

export function stagHit(x: number, u: number): { col: "body" | "leg" | "antler"; shade: number } | null {
  const bx = (x + 0.04) / 0.34;
  const bu = (u - 0.46) / 0.16;
  if (bx * bx + bu * bu <= 1) return { col: "body", shade: 0.52 + u * 0.3 };
  if (((x + 0.2) / 0.11) ** 2 + ((u - 0.61) / 0.15) ** 2 <= 1) {
    return { col: "body", shade: 0.4 + u * 0.25 };
  }
  const hx = (x + 0.47) / 0.15;
  const hu = (u - 0.77) / 0.085;
  if (hx * hx + hu * hu <= 1) return { col: "body", shade: 0.5 + (0.82 - u) * 0.6 };
  if (((x + 0.59) / 0.085) ** 2 + ((u - 0.745) / 0.048) ** 2 <= 1) {
    return { col: "body", shade: 0.34 };
  }
  const legXs = [-0.24, -0.11, 0.07, 0.22];
  for (const legX of legXs) {
    const width = 0.045 - (0.36 - u) * 0.04;
    if (u >= 0 && u < 0.38 && Math.abs(x - legX) < Math.max(width, 0.018)) {
      return { col: "leg", shade: u > 0.3 ? 0.5 : 0.26 + u * 0.5 };
    }
  }
  const antlers: Array<Array<number>> = [
    [-0.42, 0.84, -0.34, 1.0],
    [-0.34, 1.0, -0.25, 1.05],
    [-0.38, 0.94, -0.47, 1.02],
    [-0.44, 0.86, -0.53, 0.95],
    [-0.36, 0.97, -0.31, 0.91],
    [-0.4, 0.83, -0.32, 0.9],
  ];
  for (let i = 0; i < antlers.length; i += 1) {
    const seg = antlers[i];
    const ax = seg[0];
    const au = seg[1];
    const bx2 = seg[2];
    const bu2 = seg[3];
    const vx = bx2 - ax;
    const vu = bu2 - au;
    const len2 = vx * vx + vu * vu || 1;
    const k = clamp01(((x - ax) * vx + (u - au) * vu) / len2);
    const d = Math.hypot(x - (ax + vx * k), u - (au + vu * k));
    if (d < 0.024) return { col: "antler", shade: 0.6 + k * 0.3 };
  }
  if (Math.hypot(x + 0.39, u - 0.85) < 0.035) return { col: "body", shade: 0.68 };
  return null;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
