import { mixRgb, type Rgb } from "./asciiSceneTypes";

export interface VillagePalette {
  hillFar: Rgb;
  hillMid: Rgb;
  hillNear: Rgb;
  wallLight: Rgb;
  wallWarm: Rgb;
  wallShade: Rgb;
  roofLight: Rgb;
  roofMid: Rgb;
  roofShade: Rgb;
  windowGlow: Rgb;
  windowDim: Rgb;
  frame: Rgb;
  door: Rgb;
  stoneLight: Rgb;
  stoneShade: Rgb;
  path: Rgb;
  treeDark: Rgb;
  treeMid: Rgb;
  smoke: Rgb;
  lamp: Rgb;
  iron: Rgb;
}

export const DARK_VILLAGE: VillagePalette = {
  hillFar: { r: 26, g: 46, b: 46 },
  hillMid: { r: 38, g: 68, b: 54 },
  hillNear: { r: 26, g: 52, b: 42 },
  wallLight: { r: 244, g: 226, b: 196 },
  wallWarm: { r: 224, g: 186, b: 138 },
  wallShade: { r: 168, g: 138, b: 108 },
  roofLight: { r: 226, g: 118, b: 72 },
  roofMid: { r: 188, g: 82, b: 50 },
  roofShade: { r: 116, g: 48, b: 30 },
  windowGlow: { r: 255, g: 222, b: 132 },
  windowDim: { r: 176, g: 124, b: 58 },
  frame: { r: 58, g: 40, b: 28 },
  door: { r: 88, g: 54, b: 32 },
  stoneLight: { r: 160, g: 148, b: 130 },
  stoneShade: { r: 88, g: 80, b: 72 },
  path: { r: 186, g: 162, b: 126 },
  treeDark: { r: 20, g: 58, b: 46 },
  treeMid: { r: 44, g: 102, b: 72 },
  smoke: { r: 184, g: 190, b: 198 },
  lamp: { r: 255, g: 212, b: 122 },
  iron: { r: 32, g: 30, b: 34 },
};

export const LIGHT_VILLAGE: VillagePalette = {
  hillFar: { r: 86, g: 118, b: 104 },
  hillMid: { r: 74, g: 114, b: 86 },
  hillNear: { r: 54, g: 92, b: 68 },
  wallLight: { r: 224, g: 204, b: 170 },
  wallWarm: { r: 198, g: 162, b: 116 },
  wallShade: { r: 140, g: 112, b: 84 },
  roofLight: { r: 202, g: 94, b: 54 },
  roofMid: { r: 164, g: 66, b: 40 },
  roofShade: { r: 104, g: 42, b: 26 },
  windowGlow: { r: 216, g: 150, b: 36 },
  windowDim: { r: 150, g: 98, b: 24 },
  frame: { r: 64, g: 44, b: 30 },
  door: { r: 82, g: 48, b: 28 },
  stoneLight: { r: 174, g: 166, b: 150 },
  stoneShade: { r: 102, g: 96, b: 88 },
  path: { r: 176, g: 158, b: 130 },
  treeDark: { r: 34, g: 82, b: 62 },
  treeMid: { r: 66, g: 122, b: 88 },
  smoke: { r: 142, g: 148, b: 152 },
  lamp: { r: 196, g: 132, b: 34 },
  iron: { r: 46, g: 44, b: 48 },
};

export interface HouseSpec {
  nx: number;
  scale: number;
  wall: number;
  roof: number;
  chimney: boolean;
  lit: number;
}

export const HOUSES: HouseSpec[] = [
  { nx: 0.075, scale: 1, wall: 0, roof: 0, chimney: true, lit: 0.62 },
  { nx: 0.165, scale: 1.14, wall: 1, roof: 1, chimney: true, lit: 0.5 },
  { nx: 0.25, scale: 0.94, wall: 2, roof: 0, chimney: false, lit: 0.78 },
  { nx: 0.335, scale: 0.84, wall: 0, roof: 1, chimney: true, lit: 0.56 },
  { nx: 0.665, scale: 0.88, wall: 1, roof: 0, chimney: false, lit: 0.7 },
  { nx: 0.745, scale: 1.16, wall: 0, roof: 1, chimney: true, lit: 0.48 },
  { nx: 0.84, scale: 0.98, wall: 2, roof: 0, chimney: true, lit: 0.72 },
  { nx: 0.925, scale: 1.06, wall: 1, roof: 1, chimney: false, lit: 0.58 },
];

export const CYPRESSES = [0.12, 0.215, 0.3, 0.39, 0.625, 0.7, 0.8, 0.885, 0.972];
export const TOWER = { nx: 0.545, scale: 1 };

export function hillY(nx: number): number {
  return 0.805 - 0.17 * nx + 0.018 * Math.sin(nx * 9 + 0.8);
}

export function farHillY(nx: number): number {
  return 0.63 - 0.065 * nx + 0.025 * Math.sin(nx * 6 + 1.1);
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function houseWindow(
  x: number,
  y: number,
  wx: number,
  wy: number,
  t: number,
  seed: number,
  lit: number,
  pal: VillagePalette,
): Rgb | null {
  if (Math.abs(x - wx) > 0.15 || Math.abs(y - wy) > 0.13) return null;
  if (Math.abs(x - wx) < 0.035 || Math.abs(y - wy) < 0.025) return pal.frame;
  const flicker = 0.82 + 0.18 * Math.sin(t * (1.1 + seed) + seed * 5);
  const litValue = clamp01((seed * 1.7) % 1);
  if (litValue > lit) return mixRgb(pal.frame, pal.wallShade, 0.58);
  return mixRgb(pal.windowDim, pal.windowGlow, flicker);
}
