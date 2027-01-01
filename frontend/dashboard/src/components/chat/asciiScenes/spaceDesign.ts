import type { Rgb } from "./asciiSceneTypes";

export interface SpacePalette {
  star: Rgb;
  starBright: Rgb;
  starDim: Rgb;
  constellation: Rgb;
  nebulaA: Rgb;
  nebulaB: Rgb;
  moon: Rgb;
  moonShade: Rgb;
  moonGlow: Rgb;
  ridge: Rgb;
  ridgeLit: Rgb;
  pine: Rgb;
  observatory: Rgb;
  observatoryLit: Rgb;
  observatoryShade: Rgb;
  window: Rgb;
  telescope: Rgb;
  meteor: Rgb;
  meteorTail: Rgb;
  dust: Rgb;
}

export const DARK_SPACE: SpacePalette = {
  star: { r: 208, g: 220, b: 255 },
  starBright: { r: 255, g: 255, b: 255 },
  starDim: { r: 118, g: 136, b: 194 },
  constellation: { r: 146, g: 176, b: 255 },
  nebulaA: { r: 62, g: 102, b: 214 },
  nebulaB: { r: 150, g: 86, b: 214 },
  moon: { r: 244, g: 240, b: 224 },
  moonShade: { r: 172, g: 170, b: 158 },
  moonGlow: { r: 184, g: 204, b: 255 },
  ridge: { r: 14, g: 20, b: 40 },
  ridgeLit: { r: 58, g: 74, b: 118 },
  pine: { r: 10, g: 16, b: 30 },
  observatory: { r: 54, g: 62, b: 96 },
  observatoryLit: { r: 102, g: 118, b: 166 },
  observatoryShade: { r: 26, g: 32, b: 58 },
  window: { r: 255, g: 214, b: 132 },
  telescope: { r: 128, g: 142, b: 186 },
  meteor: { r: 240, g: 246, b: 255 },
  meteorTail: { r: 142, g: 176, b: 255 },
  dust: { r: 150, g: 172, b: 234 },
};

export const LIGHT_SPACE: SpacePalette = {
  star: { r: 54, g: 72, b: 132 },
  starBright: { r: 26, g: 40, b: 96 },
  starDim: { r: 116, g: 134, b: 184 },
  constellation: { r: 72, g: 96, b: 176 },
  nebulaA: { r: 122, g: 142, b: 214 },
  nebulaB: { r: 164, g: 126, b: 206 },
  moon: { r: 234, g: 212, b: 148 },
  moonShade: { r: 174, g: 150, b: 96 },
  moonGlow: { r: 190, g: 196, b: 224 },
  ridge: { r: 62, g: 78, b: 98 },
  ridgeLit: { r: 108, g: 126, b: 146 },
  pine: { r: 42, g: 60, b: 68 },
  observatory: { r: 86, g: 100, b: 126 },
  observatoryLit: { r: 142, g: 156, b: 182 },
  observatoryShade: { r: 52, g: 64, b: 88 },
  window: { r: 198, g: 134, b: 36 },
  telescope: { r: 126, g: 138, b: 164 },
  meteor: { r: 58, g: 82, b: 160 },
  meteorTail: { r: 118, g: 142, b: 204 },
  dust: { r: 90, g: 110, b: 170 },
};

export const OBSERVATORY = { nx: 0.165 };
export const MOON = { nx: 0.82, ny: 0.21 };
export const RIDGE_PINES = [0.04, 0.29, 0.38, 0.47, 0.6, 0.72, 0.84, 0.93, 0.985];

export const CONSTELLATIONS: Array<Array<[number, number]>> = [
  [
    [0.26, 0.16],
    [0.31, 0.19],
    [0.37, 0.17],
    [0.43, 0.22],
    [0.48, 0.28],
    [0.56, 0.27],
    [0.61, 0.21],
  ],
  [
    [0.68, 0.38],
    [0.73, 0.32],
    [0.79, 0.35],
    [0.84, 0.29],
    [0.88, 0.39],
  ],
];

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function ridgeY(nx: number): number {
  const hill = Math.exp(-Math.pow((nx - OBSERVATORY.nx) / 0.12, 2));
  return 0.845 - hill * 0.06 + Math.sin(nx * 7 + 1.1) * 0.026 + Math.sin(nx * 13) * 0.014;
}

