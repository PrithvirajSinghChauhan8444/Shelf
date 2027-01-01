import type { HomeBackdropScene } from "../../../types";

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Ripple {
  x: number;
  y: number;
  bornAt: number;
  maxRadius: number;
}

export interface SceneFrameState {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  t: number;
  isLight: boolean;
  compact: boolean;
  ptr: { x: number; y: number; active: boolean };
  ripples: Ripple[];
}

export interface SceneMeta {
  id: HomeBackdropScene;
  title: string;
  desc: string;
  accent: string;
}

export const HOME_BACKDROP_SCENES: SceneMeta[] = [
  {
    id: "koi_pond",
    title: "Koi Pond",
    desc: "Large smooth mosaic koi with soft shadows, ripples & click-to-feed.",
    accent: "#df6832",
  },
  {
    id: "forest",
    title: "Misty Forest",
    desc: "Layered pines & birches with drifting mist, a stag silhouette & warm fireflies.",
    accent: "#2f8f6e",
  },
  {
    id: "falling_leaves",
    title: "Autumn Drift",
    desc: "High-res maple, ginkgo & birch leaves tumbling with bokeh depth.",
    accent: "#d96a38",
  },
  {
    id: "landscape",
    title: "Alpine Lake",
    desc: "Faceted snow-capped peaks mirrored in a calm lake with a lantern skiff.",
    accent: "#6e9bd1",
  },
  {
    id: "village",
    title: "Hillside Village",
    desc: "Terracotta cottages, bell tower, cypresses & drifting chimney smoke at dusk.",
    accent: "#d97a4a",
  },
  {
    id: "space",
    title: "Starlit Observatory",
    desc: "Crescent moon, constellations, meteors & a hillside observatory tracking the sky.",
    accent: "#8aa4ff",
  },
  {
    id: "botanical",
    title: "Botanical Garden",
    desc: "High-res blue rose, violet iris, sakura peony, marigold & camellia.",
    accent: "#4d8eff",
  },
  {
    id: "none",
    title: "None",
    desc: "Pure quiet obsidian or porcelain canvas.",
    accent: "#7a8290",
  },
];

const STORAGE_KEY = "shelf_home_backdrop_v5";
const LEGACY_STORAGE_KEYS = ["shelf_home_backdrop_v4", "shelf_home_backdrop_v3"];
const LEGACY_SCENE_MAP: Record<string, HomeBackdropScene> = {
  creative_morph: "forest",
  particle_silk: "landscape",
  origami_cranes: "forest",
  floating_lanterns: "village",
};

export function readBackdropScene(): HomeBackdropScene {
  if (typeof window === "undefined") return "koi_pond";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (HOME_BACKDROP_SCENES.some((item) => item.id === raw)) {
      return raw as HomeBackdropScene;
    }
    for (const key of LEGACY_STORAGE_KEYS) {
      const legacy = window.localStorage.getItem(key);
      if (!legacy) continue;
      if (HOME_BACKDROP_SCENES.some((item) => item.id === legacy)) {
        return legacy as HomeBackdropScene;
      }
      if (LEGACY_SCENE_MAP[legacy]) return LEGACY_SCENE_MAP[legacy];
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return "koi_pond";
}

export function saveBackdropScene(scene: HomeBackdropScene): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, scene);
  } catch {
    // Ignore storage access errors.
  }
}

export function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

/**
 * Dense field of ultra-small vertical micro-particles & rising dust specks
 * adding depth, scale, and quiet photographic motion across every scene.
 */
export function drawVerticalParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isLight: boolean,
  compact: boolean,
  tint?: Rgb,
): void {
  const count = compact ? 52 : 280;
  const col = tint ?? (isLight ? { r: 28, g: 34, b: 48 } : { r: 214, g: 222, b: 238 });

  for (let i = 0; i < count; i += 1) {
    const seedX = hash2d(i, 1.7);
    const seedY = hash2d(i, 7.3);
    const depth = hash2d(i, 13.1);

    const speed = 0.012 + depth * 0.036;
    const sway = Math.sin(t * (0.4 + depth * 0.5) + i * 1.9) * (compact ? 2 : 7) * depth;
    const x = seedX * width + sway;
    const y = (((seedY - t * speed) % 1) + 1) % 1 * height;

    const flicker = 0.65 + 0.35 * Math.sin(t * (1.2 + depth * 1.8) + i * 3.1);
    const alpha = (isLight ? 0.08 + depth * 0.22 : 0.1 + depth * 0.32) * flicker;

    const w = depth > 0.85 ? 1.5 : 1;
    const h = i % 2 === 0 ? 1 + depth * (compact ? 2.5 : 6) : w;

    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, w, h);
  }
}

/**
 * Delicate circular ripple rings composed of tiny monochrome ASCII ticks
 * matching the moody koi pond aesthetic.
 */
export function drawAsciiRipples(
  ctx: CanvasRenderingContext2D,
  ripples: Ripple[],
  t: number,
  isLight: boolean,
  lifeSeconds = 3.8,
): void {
  ctx.font = '500 6.5px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const ringChars = ["·", ":", "/", "\\", "-", "."];

  for (let i = 0; i < ripples.length; i += 1) {
    const rip = ripples[i];
    const progress = Math.max(0, Math.min(1, (t - rip.bornAt) / lifeSeconds));
    const eased = 1 - Math.pow(1 - progress, 2.15);
    const rad = Math.max(6, 8 + eased * rip.maxRadius);
    const alpha = (1 - progress) * (isLight ? 0.28 : 0.42);
    const steps = Math.max(14, Math.floor((Math.PI * 2 * rad) / 10));

    ctx.fillStyle = isLight
      ? `rgba(28, 34, 48, ${alpha.toFixed(3)})`
      : `rgba(208, 214, 224, ${alpha.toFixed(3)})`;

    for (let s = 0; s < steps; s += 1) {
      if ((s + i * 2) % 3 === 1) continue;
      const a = (s / steps) * Math.PI * 2 + progress * 0.25;
      ctx.fillText(
        ringChars[(s + i) % ringChars.length],
        rip.x + Math.cos(a) * rad,
        rip.y + Math.sin(a) * rad,
      );
    }
  }
}
