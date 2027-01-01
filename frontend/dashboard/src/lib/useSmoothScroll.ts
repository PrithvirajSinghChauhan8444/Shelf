import { gsap } from "gsap";
import Lenis from "lenis";
import { useEffect } from "react";
import { prefersReducedMotion, REDUCED_MOTION_QUERY } from "./motion";

const SMOOTH_SCROLL_LERP = 0.1;

/**
 * Owns the single Lenis controller for the dashboard. Body/#root stay
 * overflow-hidden, so `allowNestedScroll: "smooth"` is what lets Lenis adopt
 * every internal scroll pane (stage, chat transcript, rails, dialogs) on first
 * wheel or touch gesture. Skipped entirely under reduced motion.
 *
 * Lenis is stepped from GSAP's ticker so smooth scroll, route morphs, and
 * every other GSAP timeline share one scheduler frame.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    let lenis: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;

    const teardownLenis = () => {
      if (tick) {
        gsap.ticker.remove(tick);
        tick = null;
        gsap.ticker.lagSmoothing(500, 33);
      }
      lenis?.destroy();
      lenis = null;
    };

    const syncController = () => {
      if (motionQuery.matches || prefersReducedMotion()) {
        teardownLenis();
        return;
      }
      if (lenis) return;
      const controller = new Lenis({
        autoRaf: false,
        allowNestedScroll: "smooth",
        lerp: SMOOTH_SCROLL_LERP,
        smoothWheel: true,
        smoothKeyboard: true,
        respectReducedMotion: true,
      });
      lenis = controller;
      gsap.ticker.lagSmoothing(0);
      tick = (time: number) => {
        controller.raf(time * 1000);
      };
      gsap.ticker.add(tick);
    };

    syncController();
    motionQuery.addEventListener("change", syncController);
    return () => {
      motionQuery.removeEventListener("change", syncController);
      teardownLenis();
    };
  }, []);
}
