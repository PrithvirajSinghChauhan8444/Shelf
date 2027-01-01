export interface SceneOffscreen {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const OFFSCREEN_CACHE = new WeakMap<CanvasRenderingContext2D, SceneOffscreen>();

export function getSceneOffscreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): SceneOffscreen {
  let cached = OFFSCREEN_CACHE.get(ctx);
  if (!cached) {
    const canvas = document.createElement("canvas");
    cached = { canvas, ctx: canvas.getContext("2d") ?? ctx };
    OFFSCREEN_CACHE.set(ctx, cached);
  }
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  if (cached.canvas.width !== w || cached.canvas.height !== h) {
    cached.canvas.width = w;
    cached.canvas.height = h;
  }
  cached.ctx.clearRect(0, 0, w, h);
  return cached;
}

export interface GlassPassSettings {
  blurCompact: number;
  blurFull: number;
  alphaLight: number;
  alphaDark: number;
  sharpLight: number;
  sharpDark: number;
}

export const GLASS_CREATIVE: GlassPassSettings = {
  blurCompact: 1.6,
  blurFull: 2.8,
  alphaLight: 0.48,
  alphaDark: 0.58,
  sharpLight: 0.8,
  sharpDark: 0.86,
};

export const GLASS_SILK: GlassPassSettings = {
  blurCompact: 1.4,
  blurFull: 2.6,
  alphaLight: 0.44,
  alphaDark: 0.62,
  sharpLight: 0.82,
  sharpDark: 0.88,
};

export const GLASS_BOTANICAL: GlassPassSettings = {
  blurCompact: 1.8,
  blurFull: 3.2,
  alphaLight: 0.52,
  alphaDark: 0.62,
  sharpLight: 0.84,
  sharpDark: 0.88,
};

export const GLASS_KOI: GlassPassSettings = {
  blurCompact: 1.2,
  blurFull: 2.2,
  alphaLight: 0.55,
  alphaDark: 0.58,
  sharpLight: 0.72,
  sharpDark: 0.78,
};

/** Reproduces the existing internal glassmorphic blur + crisp overlay passes. */
export function compositeGlassPass(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  isLight: boolean,
  compact: boolean,
  settings: GlassPassSettings,
): void {
  ctx.save();
  ctx.filter = `blur(${compact ? settings.blurCompact : settings.blurFull}px)`;
  ctx.globalAlpha = isLight ? settings.alphaLight : settings.alphaDark;
  ctx.drawImage(source, 0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = isLight ? settings.sharpLight : settings.sharpDark;
  ctx.drawImage(source, 0, 0, width, height);
  ctx.restore();
}
