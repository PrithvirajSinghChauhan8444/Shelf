import { Keyboard, X } from "lucide-react";
import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { glassPanelVariants, SPRING_SMOOTH } from "../../lib/motion";
import { useOverlayLayer } from "../../lib/useOverlayLayer";

interface ShortcutsCheatSheetProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{ title: string; items: Array<{ keys: string[]; description: string }> }> = [
  {
    title: "Global",
    items: [
      { keys: ["⌘/Ctrl", "K"], description: "Open command palette" },
      { keys: ["⌘/Ctrl", "J"], description: "Toggle Shelf Agent" },
      { keys: ["?"], description: "Show this keyboard shortcut sheet" },
      { keys: ["["], description: "Expand or collapse the navigation rail" },
      { keys: ["Esc"], description: "Close the topmost overlay or menu" },
    ],
  },
  {
    title: "Quick navigation",
    items: [
      { keys: ["g", "l"], description: "Go to Library" },
      { keys: ["g", "s"], description: "Go to Search" },
      { keys: ["g", "t"], description: "Go to Timeline" },
      { keys: ["g", "c"], description: "Go to Chat home" },
      { keys: ["g", "e"], description: "Go to Settings" },
    ],
  },
  {
    title: "Library & preview",
    items: [
      { keys: ["Tab"], description: "Move focus through tiles and controls" },
      { keys: ["Enter / Space"], description: "Open focused file in preview" },
      { keys: ["← / →"], description: "Previous or next file in the lightbox" },
      { keys: ["+ / −"], description: "Zoom image in the lightbox" },
      { keys: ["0"], description: "Reset lightbox zoom" },
      { keys: ["Right-click"], description: "Open file context menu" },
    ],
  },
  {
    title: "Search",
    items: [
      { keys: ["Enter"], description: "Run search immediately" },
      { keys: ["↑ / ↓"], description: "Move through palette results" },
    ],
  },
];

export function ShortcutsCheatSheet({ open, onClose }: ShortcutsCheatSheetProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  useOverlayLayer({
    open,
    onEscape: onClose,
    containerRef: dialogRef,
    initialFocusRef: closeRef,
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="shortcuts-dialog"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={glassPanelVariants}
            transition={SPRING_SMOOTH}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="shortcuts-dialog-head">
              <span className="shortcuts-title">
                <Keyboard size={16} aria-hidden="true" />
                <h2>Keyboard shortcuts</h2>
              </span>
              <button
                ref={closeRef}
                type="button"
                className="btn btn--icon-sm btn--ghost pressable"
                aria-label="Close keyboard shortcuts"
                onClick={onClose}
              >
                <X size={15} />
              </button>
            </header>
            <div className="shortcuts-grid shelf-scroll">
              {SHORTCUT_GROUPS.map((group) => (
                <section key={group.title} className="shortcuts-group" aria-label={group.title}>
                  <h3 className="label-sm">{group.title}</h3>
                  <ul>
                    {group.items.map((item) => (
                      <li key={`${group.title}-${item.description}`}>
                        <span>{item.description}</span>
                        <span className="shortcut-keys">
                          {item.keys.map((key) => (
                            <kbd key={key} className="kbd">{key}</kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
