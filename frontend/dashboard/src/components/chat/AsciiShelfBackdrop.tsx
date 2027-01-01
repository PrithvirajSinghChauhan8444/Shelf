import { gsap } from "gsap";
import { useEffect, useRef } from "react";
import type { HomeBackdropScene } from "../../types";
import { type Ripple, type SceneFrameState } from "./asciiScenes/asciiSceneTypes";
import { renderBotanicalScene } from "./asciiScenes/sceneBotanical";
import { renderFallingLeavesScene } from "./asciiScenes/sceneFallingLeaves";
import { renderForestScene } from "./asciiScenes/sceneForest";
import { renderKoiPondScene } from "./asciiScenes/sceneKoiPond";
import { renderLandscapeScene } from "./asciiScenes/sceneLandscape";
import { renderSpaceScene } from "./asciiScenes/sceneSpace";
import { renderVillageScene } from "./asciiScenes/sceneVillage";

interface AsciiShelfBackdropProps {
  visible: boolean;
  scene: HomeBackdropScene;
  compact?: boolean;
}

const MAX_RIPPLES = 10;
const RIPPLE_LIFE_S = 3.8;

const SCENE_RENDERERS: Record<
  Exclude<HomeBackdropScene, "none">,
  (state: SceneFrameState) => void
> = {
  koi_pond: renderKoiPondScene,
  forest: renderForestScene,
  falling_leaves: renderFallingLeavesScene,
  landscape: renderLandscapeScene,
  village: renderVillageScene,
  space: renderSpaceScene,
  botanical: renderBotanicalScene,
};

function resolveTheme(): "dark" | "light" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * Orchestrates Shelf's selectable fine-particle & pixel-mosaic backdrop scenes.
 * Adapts to dark/light themes, pauses on hidden tabs or active chats, and
 * renders a serene static composition under prefers-reduced-motion.
 */
export function AsciiShelfBackdrop({
  visible,
  scene,
  compact = false,
}: AsciiShelfBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -1000,
    y: -1000,
    active: false,
  });
  const ripplesRef = useRef<Ripple[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible || scene === "none") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const renderer = SCENE_RENDERERS[scene];
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const coarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: coarse)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let theme = resolveTheme();
    let tickerActive = false;
    let isTabVisible = !document.hidden;
    let lastAmbientRipple = -2;
    const startedAt = performance.now();

    const measure = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = Math.max(1, parent.clientWidth);
      height = Math.max(1, parent.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (nowMs: number) => {
      if (width <= 1 || height <= 1) return;
      const t = reducedMotion ? 2.8 : Math.max(0, (nowMs - startedAt) / 1000);
      const isLight = theme === "light";

      ctx.clearRect(0, 0, width, height);

      const ripples = ripplesRef.current;
      if (!compact && !reducedMotion && scene === "koi_pond" && t - lastAmbientRipple > 1.85) {
        lastAmbientRipple = t;
        ripples.push({
          x: (0.1 + Math.random() * 0.8) * width,
          y: (0.14 + Math.random() * 0.72) * height,
          bornAt: t,
          maxRadius: 68 + Math.random() * 48,
        });
        if (ripples.length > MAX_RIPPLES) ripples.shift();
      }
      while (ripples.length > 0 && t - ripples[0].bornAt > RIPPLE_LIFE_S) {
        ripples.shift();
      }

      renderer({
        ctx,
        width,
        height,
        t,
        isLight,
        compact,
        ptr: pointerRef.current,
        ripples,
      });
    };

    const tick = () => {
      if (!isTabVisible) {
        stopTicker();
        return;
      }
      drawFrame(performance.now());
    };

    const startTicker = () => {
      if (tickerActive || !isTabVisible) return;
      tickerActive = true;
      gsap.ticker.add(tick);
    };

    const stopTicker = () => {
      if (!tickerActive) return;
      tickerActive = false;
      gsap.ticker.remove(tick);
    };

    const start = () => {
      drawFrame(performance.now());
      if (reducedMotion) return;
      startTicker();
    };

    measure();
    start();

    const resizeObserver = new ResizeObserver(() => {
      measure();
      drawFrame(performance.now());
    });
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

    const themeObserver = new MutationObserver(() => {
      theme = resolveTheme();
      drawFrame(performance.now());
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const onVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        start();
      } else {
        stopTicker();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const host = canvas.parentElement;
    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current.x = event.clientX - rect.left;
      pointerRef.current.y = event.clientY - rect.top;
      pointerRef.current.active = true;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (reducedMotion || compact) return;
      const rect = canvas.getBoundingClientRect();
      const nowSec = Math.max(0, (performance.now() - startedAt) / 1000);
      ripplesRef.current.push({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        bornAt: nowSec,
        maxRadius: 120,
      });
      if (ripplesRef.current.length > MAX_RIPPLES) ripplesRef.current.shift();
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    if (!compact && !coarsePointer && host) {
      host.addEventListener("pointermove", onPointerMove, { passive: true });
      host.addEventListener("pointerdown", onPointerDown, { passive: true });
      host.addEventListener("pointerleave", onPointerLeave, { passive: true });
    }

    return () => {
      stopTicker();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (host) {
        host.removeEventListener("pointermove", onPointerMove);
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("pointerleave", onPointerLeave);
      }
    };
  }, [compact, scene, visible]);

  if (scene === "none") return null;

  return (
    <div
      className={`ascii-backdrop${visible ? " ascii-backdrop--visible" : ""}${compact ? " ascii-backdrop--compact" : ""}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="ascii-backdrop-canvas" />
    </div>
  );
}
