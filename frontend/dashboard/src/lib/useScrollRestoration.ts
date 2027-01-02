import { useEffect, type RefObject } from "react";

const STORAGE_KEY = "shelf_scroll_positions_v1";

type ScrollMap = Record<string, number>;

function readMap(): ScrollMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as ScrollMap) : {};
  } catch {
    return {};
  }
}

function writeMap(map: ScrollMap): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota/restricted errors.
  }
}

/**
 * Persists and restores the scroll offset of a container per route key so
 * back/forward navigation returns to the same reading position.
 */
export function useScrollRestoration(
  containerRef: RefObject<HTMLElement | null>,
  key: string,
  enabled = true,
): void {
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled) return;
    const activeKey = key;

    const map = readMap();
    const saved = map[activeKey];
    if (typeof saved === "number" && saved > 0) {
      const frame = window.requestAnimationFrame(() => {
        el.scrollTop = saved;
      });
      window.setTimeout(() => {
        if (Math.abs(el.scrollTop - saved) > 2) el.scrollTop = saved;
      }, 60);
      let rafId: number | null = null;
      const save = () => {
        if (rafId !== null) return;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          const next = readMap();
          next[activeKey] = el.scrollTop;
          writeMap(next);
        });
      };
      el.addEventListener("scroll", save, { passive: true });
      return () => {
        window.cancelAnimationFrame(frame);
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        el.removeEventListener("scroll", save);
        const finalMap = readMap();
        finalMap[activeKey] = el.scrollTop;
        writeMap(finalMap);
      };
    }

    let rafId: number | null = null;
    const save = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const next = readMap();
        next[activeKey] = el.scrollTop;
        writeMap(next);
      });
    };
    el.addEventListener("scroll", save, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", save);
      const finalMap = readMap();
      finalMap[activeKey] = el.scrollTop;
      writeMap(finalMap);
    };
  }, [containerRef, enabled, key]);
}
