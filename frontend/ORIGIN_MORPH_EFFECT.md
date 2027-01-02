# Origin-Morph Hover-Strip & Live-Page Expansion Effect

A self-contained specification for the opaque **Origin-Morph** hover preview and responsive click-to-page expansion effect implemented in Shelf's desktop navbar.

> **Core rule:** Never show an empty box, a skeleton wireframe, a delayed text fade, or a translucent ghost while moving. Always render the **real content** inside an **opaque surface** from frame 1.

---

## 1. The Effect in Two Beats

### Beat 1 — Hover Preview (Opaque Arising Pop-up)
When the pointer hovers (or focuses) a **non-active** item in the icon rail:
1. Gate with hover intent before opening so fast pointer sweeps don't flicker: `110ms` dwell (`HOVER_INTENT_DWELL_MS`) with a `6px` movement tolerance (`HOVER_INTENT_MOVE_TOLERANCE_PX`); movement beyond the tolerance resets the dwell timer.
2. Measure the anchor button's live `DOMRect` (`left`, `top`, `width`, `height`, `borderRadius: 12`).
3. Mount a single **100% opaque** card (`background: var(--surface-elevated)`, `opacity: 1` from frame 1) starting at the exact anchor bounds (`38×38`, `border-radius: 12px`).
4. Spring the card outward (`SPRING_POPOVER`) to its viewport-clamped resting rect (`280px × measuredHeight`, `border-radius: 18px`, `anchor.right + 12px`).
5. Render the **real widget immediately** inside the card and scale it directly with the box (`scaleX: anchorW / 280`, `scaleY: anchorH / cardH` → `1, 1` with `transform-origin: top left` on the same `SPRING_POPOVER`).
6. Keep a `140ms` close grace timer (`NAV_HOVER_CLOSE_DELAY_MS`) so the pointer can travel onto the card to inspect or click it; on close, retract with critically damped `SPRING_POPOVER_EXIT` plus a `200ms` opacity fade (no abrupt collapse).
7. Retarget the same card smoothly with zero delay when moving between non-active icons.
8. **Active-page guard:** If the user hovers or focuses the **currently active** page's icon, immediately cancel any open timer and close any open preview. Never show a widget for the page already open.

### Beat 2 — Click Expansion (Live Page Responsive Reflow)
When the user clicks either a non-active nav icon or its open preview card:
1. Capture `fromRect`: the live on-screen rect of the open preview card (`borderRadius: 18`), or the icon button's rect (`borderRadius: 12`) if clicked before the peek opened.
2. Close the hover preview card immediately — **never spawn a duplicate overlay box**.
3. Measure `toRect`: the live `DOMRect` of `main.stage-scroll` (`borderRadius: 0`).
4. Mount the **real destination page** wrapped in `.route-morph-frame` (`position: fixed; z-index: 60; overflow: hidden; background: var(--ground); border: 1px solid var(--border-strong); box-shadow: var(--shadow-dialog)`), matching `main.stage-scroll`'s exact padding (`--padded` or `--flush`).
5. Animate `left`, `top`, `width`, `height`, and `borderRadius` on `SPRING_MORPH` from `fromRect` → `toRect`. Because real CSS dimensions animate (not `scale()`), Grids and Flex rows **genuinely expand and reflow responsively** inside the opaque box.
6. Keep the left rail above the expanding frame (`z-index: 70 > 60`) so the navigation stays grounded.
7. On animation complete (or an `850ms` safety timer), clear `.route-morph-frame` back to native document flow with zero layout shift.

---

## 2. Exact Timing & Physics

| Constant | Value | Purpose |
| --- | --- | --- |
| `SPRING_POPOVER` | `{ type: "spring", bounce: 0, duration: 0.42 }` | Smooth hover pop-up open |
| `SPRING_POPOVER_EXIT` | `{ type: "spring", bounce: 0, duration: 0.32 }` | Smooth hover pop-up close/retract |
| `SPRING_PEEK` | `{ type: "spring", bounce: 0.08, duration: 0.56 }` | Legacy preview card / drop-up open |
| `SPRING_MORPH` | `{ type: "spring", bounce: 0, duration: 0.68 }` | Live destination page expansion (no wobble) |
| `HOVER_INTENT_DWELL_MS` | `110` | Dwell required before committing hover preview |
| `HOVER_INTENT_MOVE_TOLERANCE_PX` | `6` | Pointer movement that resets the dwell timer |
| `NAV_HOVER_CLOSE_DELAY_MS` | `140` | Pointer-bridge grace period onto the card |
| Close animation | `SPRING_POPOVER_EXIT` + `200ms` opacity fade | Smooth retract, no abrupt collapse |
| Safety release timer | `850ms` | Guarantees `.route-morph-frame` always clears |
| `PEEK_WIDTH` / `PEEK_GAP` | `280px` / `12px` | Floating widget card width and rail offset |

---

## 3. Non-Negotiable Constraints

- **Opaque from frame 1:** Use solid `--surface-elevated` (`#191919` dark / `#ffffff` light) on `.nav-peek-card` and solid `--ground` on `.route-morph-frame`. Never let background text bleed through while moving.
- **No skeletons, no delayed text:** Real widget content is visible at `opacity: 1` inside the expanding peek card; real destination page content is visible inside `.route-morph-frame`.
- **Single-element ownership:** Do not run a shrinking card exit alongside a separate expanding overlay. One hover card (`idle` | `peek` | `closing`), then the real page wrapper itself expands.
- **No inherited popover clamps:** Do not put `.popover-surface` (`min-width: 176px; padding: 5px;`) on `.nav-peek-card`, or the initial frame won't start at the exact `38×38` icon size.
- **Stable nav button wrappers:** Never swap `<Tooltip>` vs `<span>` around desktop nav buttons when `active` changes — doing so remounts buttons and flashes competing tooltip pills.
- **Exact padding parity:** `.route-morph-frame--padded` must match `main.stage-scroll` padding (`20px 28px 36px` desktop, `16px 14px 28px` mobile) so releasing `position: fixed` causes zero pixel shift.
- **Coarse pointers & reduced motion:**
  - Disable hover previews on `(pointer: coarse)` and inside mobile drawers.
  - Under `prefers-reduced-motion: reduce`, skip geometry morphs and use a `100–120ms` opacity fade / instant route swap.

---

## 4. Reference Implementation Files

- Motion tokens & `captureMorphRect()`: [motion.ts](dashboard/src/lib/motion.ts)
- Opaque hover card (`idle` | `peek` | `closing`): [NavMorphPortal.tsx](dashboard/src/components/shell/NavMorphPortal.tsx)
- Static glanceable widgets per route: [NavHoverWidget.tsx](dashboard/src/components/shell/NavHoverWidget.tsx)
- Live preview data builder: [navPreviewData.ts](dashboard/src/components/shell/navPreviewData.ts)
- Trigger wiring & active-page guard: [LeftRail.tsx](dashboard/src/components/shell/LeftRail.tsx)
- Live page `.route-morph-frame` expansion: [App.tsx](dashboard/src/App.tsx)
- Card & frame styles: [shell.css](dashboard/src/styles/shell.css)

---

## 5. Minimal CSS Contract

```css
.nav-peek-card {
  position: fixed;
  z-index: 860;
  display: block;
  min-width: 0;
  margin: 0;
  padding: 0;
  text-align: left;
  overflow: hidden;
  border-radius: 18px;
  color: var(--ink-primary);
  cursor: pointer;
  background: var(--surface-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-popover), inset 0 1px 0 var(--specular-edge);
}

.nav-peek-scaler {
  position: relative;
  overflow: hidden;
}

.route-morph-frame {
  position: fixed;
  z-index: 60;
  overflow: hidden;
  background: var(--ground);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-dialog);
}

.route-morph-frame--padded {
  padding: 20px 28px 36px;
}

.route-morph-frame--flush {
  padding: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

@media (max-width: 640px) {
  .route-morph-frame--padded {
    padding: 16px 14px 28px;
  }
}
```
