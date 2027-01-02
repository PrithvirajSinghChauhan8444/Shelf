import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

interface OverlayLayer {
  id: string;
  onEscape: () => void;
  getContainer: () => HTMLElement | null;
  lockScroll: boolean;
}

interface OverlayStackValue {
  pushLayer: (layer: OverlayLayer) => () => void;
}

const OverlayStackContext = createContext<OverlayStackValue | null>(null);

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hasAttribute("aria-hidden") && element.offsetParent !== null,
  );
}

/**
 * Provides a LIFO overlay stack so nested overlays handle Escape in order,
 * trap Tab focus inside the topmost surface, and share scroll locking.
 */
export function OverlayStackProvider({ children }: { children: ReactNode }) {
  const stackRef = useRef<OverlayLayer[]>([]);
  const lockCountRef = useRef(0);

  const syncScrollLock = useCallback(() => {
    if (typeof document === "undefined") return;
    document.body.classList.toggle("shelf-modal-open", lockCountRef.current > 0);
  }, []);

  const pushLayer = useCallback(
    (layer: OverlayLayer) => {
      stackRef.current.push(layer);
      if (layer.lockScroll) {
        lockCountRef.current += 1;
        syncScrollLock();
      }
      return () => {
        const idx = stackRef.current.findIndex((item) => item.id === layer.id);
        if (idx >= 0) stackRef.current.splice(idx, 1);
        if (layer.lockScroll) {
          lockCountRef.current = Math.max(0, lockCountRef.current - 1);
          syncScrollLock();
        }
      };
    },
    [syncScrollLock],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const top = stackRef.current[stackRef.current.length - 1];
      if (!top) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        top.onEscape();
        return;
      }

      if (event.key === "Tab") {
        const container = top.getContainer();
        if (!container) return;
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          event.preventDefault();
          container.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!container.contains(active)) {
          event.preventDefault();
          first.focus();
          return;
        }
        if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const value = useMemo<OverlayStackValue>(() => ({ pushLayer }), [pushLayer]);

  return <OverlayStackContext.Provider value={value}>{children}</OverlayStackContext.Provider>;
}

export function useOverlayStack(): OverlayStackValue {
  const ctx = useContext(OverlayStackContext);
  if (!ctx) {
    throw new Error("useOverlayStack must be used within an OverlayStackProvider");
  }
  return ctx;
}
