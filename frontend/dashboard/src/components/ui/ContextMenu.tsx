import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useOverlayLayer } from "../../lib/useOverlayLayer";

export interface ContextMenuAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
}

interface ContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  actions: ContextMenuAction[];
  onClose: () => void;
  ariaLabel?: string;
}

const ITEM_HEIGHT = 34;
const MENU_WIDTH = 208;

/** Portalled, collision-aware right-click menu with roving keyboard support. */
export function ContextMenu({ open, x, y, actions, onClose, ariaLabel = "Context actions" }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useOverlayLayer({
    open,
    onEscape: onClose,
    containerRef: menuRef,
    restoreFocus: true,
    lockScroll: false,
  });

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      onClose();
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [onClose, open]);

  if (!open || typeof document === "undefined") return null;

  const estimatedHeight = actions.length * ITEM_HEIGHT + 12;
  const left = Math.max(8, Math.min(x, window.innerWidth - MENU_WIDTH - 8));
  const top = Math.max(8, Math.min(y, window.innerHeight - estimatedHeight - 8));

  const focusItem = (index: number) => {
    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']:not([disabled])");
    if (!items || items.length === 0) return;
    const next = ((index % items.length) + items.length) % items.length;
    items[next].focus();
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      className="context-menu"
      style={{ top, left, width: MENU_WIDTH }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']:not([disabled])") ?? []);
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          focusItem(current + 1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']:not([disabled])") ?? []);
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          focusItem(current - 1);
        }
      }}
    >
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          disabled={action.disabled}
          className={`context-menu-item${action.tone === "danger" ? " context-menu-item--danger" : ""}`}
          onClick={() => {
            action.onSelect();
            onClose();
          }}
        >
          {action.icon && <span className="context-menu-icon" aria-hidden="true">{action.icon}</span>}
          <span>{action.label}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
