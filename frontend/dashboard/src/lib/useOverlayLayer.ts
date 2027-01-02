import { useEffect, useId, useRef, type RefObject } from "react";
import { useOverlayStack } from "../state/OverlayStackContext";

export interface OverlayLayerOptions {
  open: boolean;
  onEscape: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocus?: boolean;
  lockScroll?: boolean;
}

/**
 * Registers a modal/overlay with the shared LIFO stack: scroll lock, Escape
 * routing to only the topmost layer, initial focus, and focus restoration.
 */
export function useOverlayLayer({
  open,
  onEscape,
  containerRef,
  initialFocusRef,
  restoreFocus = true,
  lockScroll = true,
}: OverlayLayerOptions): void {
  const { pushLayer } = useOverlayStack();
  const layerId = useId();
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;

  useEffect(() => {
    if (!open) return;
    const previousActive = document.activeElement as HTMLElement | null;
    const release = pushLayer({
      id: layerId,
      onEscape: () => escapeRef.current(),
      getContainer: () => containerRef.current,
      lockScroll,
    });

    const focusTimer = window.setTimeout(() => {
      const target = initialFocusRef?.current ?? containerRef.current;
      if (target) {
        if (!target.hasAttribute("tabindex") && target === containerRef.current) {
          target.setAttribute("tabindex", "-1");
        }
        target.focus({ preventScroll: true });
      }
    }, 20);

    return () => {
      window.clearTimeout(focusTimer);
      release();
      if (restoreFocus && previousActive && previousActive.isConnected) {
        previousActive.focus({ preventScroll: true });
      }
    };
    // layerId is stable and refs/callbacks are read through refs or stable containers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lockScroll, restoreFocus]);
}
