# Flowing Dock Lens Effect

A self-contained specification for the curved capsule dock and **single shared translucent flowing lens** implemented in Shelf's desktop navigation bar.

> **Core rule:** Never fade separate per-button highlight boxes in and out, and never use Framer Motion `layoutId` inside transformed or morphing rails. Render **one shared active anchor** and **one shared translucent glass lens**, driven by pure local `offsetTop` coordinates and parent `<nav>` pointer tracking so motion flows continuously with zero gap dip-back.

---

## 1. Visual Anatomy & Layering

The desktop floating dock (`.left-rail-shell--dock`) is a vertically centered, full-capsule frosted rail (`width: 50px`, `border-radius: var(--r-pill)`) containing the 5 primary navigation icons (`Library`, `Search`, `Chat`, `Manage`, `Settings`). The brand logo is omitted on desktop so the middle icon sits at the exact vertical center of both the capsule and the viewport.

Inside `<nav className="icon-strip-nav icon-strip-nav--dock">` (`position: relative`), three layers stack cleanly:

| Layer | Element | `z-index` | Size & Shape | Role |
| --- | --- | --- | --- | --- |
| Back | `.rail-dock-active-anchor` | `0` | `36×36px`, `r: 13px` | Compact translucent marker that stays on the active route at rest and whenever the lens hovers another icon. Hidden only while the lens itself hovers the active icon. |
| Middle | `.rail-dock-lens` | `1` | `66×58px`, `r: 19px` | Single shared translucent glass lens protruding `8px` past each side of the `50px` rail. Shown **only while hovering** the dock (or while a hover submenu is engaged); hidden at rest on the selected page. Shifts smoothly between hovered-glass and active-glass tints. |
| Front | `.rail-icon-btn--dock` | `2` (`3` when expanded) | `36×36px` fixed slot | Transparent hit-target button carrying the icon (`.rail-dock-glyph`) and micro label (`.rail-dock-label`). |

Both `.left-rail-shell--dock` and `.icon-strip--dock` set `overflow: visible` so the `66×58px` lens protrudes cleanly past the curved capsule without clipping, while keeping sibling button slots fixed in layout flow (zero hover flicker or reflow).

---

## 2. Interaction Mechanics

### Target Resolution
```ts
const activeDockGroup =
  DESKTOP_DOCK_ITEMS.find((item) => item.routes.includes(route))?.id ?? null;
const expandedDockGroup = isFloatingDock
  ? (hoveredDockItem ?? activeSubmenu ?? null)
  : null;
const isLensOnActive =
  expandedDockGroup !== null && expandedDockGroup === activeDockGroup;
```

- **At rest (selected page, no hover):** The flowing lens is hidden (`opacity: 0`, `scale: 0.9`); `.rail-dock-active-anchor` is visible on `activeDockGroup`. The lens is **never** applied to the selected route at rest.
- **On hover across the dock:** The lens appears and glides continuously to `hoveredDockItem`. Hovering the active icon uses `.rail-dock-lens--active` styling and hides `.rail-dock-active-anchor`; hovering a non-active icon keeps the active anchor visible so wayfinding is preserved.
- **While inside a submenu popover:** `hoveredDockItem` clears on `<nav>` leave, but `activeSubmenu` keeps `expandedDockGroup` locked on that icon with zero movement until hover-out.
- **On pointer leave:** The lens fades out and retracts its scale; the active anchor remains on the selected route.
- **On click / route change:** `activeAnchorY` converges on the newly selected icon. If the pointer is still hovering, the lens stays on the hovered icon (active tint when that icon is the new route); once the pointer leaves, the lens hides and the anchor remains.

### Gap-Free Pointer Tracking (No Dip-Back)
Track pointer events on the full `.icon-strip--dock` capsule — **not** on individual buttons:
- `onPointerEnter` / `onPointerMove` call `pickClosestDockItem(event.clientY)`, selecting whichever button's vertical center is closest to the pointer.
- Moving slowly or even pausing inside the `18px` gap between buttons never fires `onPointerLeave`, so the lens **never dips back toward the selected icon** mid-travel.
- Hover intent gates commits: a pointer must dwell `110ms` within a `6px` movement tolerance over the same button before the lens, label, and submenu commit; movement beyond tolerance resets the dwell, so fast sweeps never trigger the hover cascade. Click, keyboard focus, and active route feedback remain instant.
- Pointer tracking lives on the full `.icon-strip--dock` capsule (including its top/bottom padding), so hovering the capsule cap near the first or last icon still selects that nearest icon instead of leaving hover stuck elsewhere.
- `onPointerLeave` fires only when the pointer truly exits the capsule, clearing `hoveredDockItem` and scheduling submenu close.
- Selecting a dock icon or any destination inside a submenu/folder flyout navigates and dismisses the hover popover immediately without waiting for hover-out, so the destination page expands cleanly from the captured popover rect; passive hover-out still retracts normally, plus explicit close/Escape.
- Switching hovered dock icons (or nested folder flyout rows) is sequential: the previous popover must finish exiting (`AnimatePresence onExitComplete`) before the next one starts entering, preventing overlapping exit/enter collisions.
- Keyboard `onFocus` selects the focused item immediately; `onBlur` ignores focus transfers staying inside `dockNavRef`, `popoverRef`, or `folderFlyoutRef`.
- Sessions surface handoff: the hover Sessions card and pinned Sessions panel are one mounted surface (`SessionsSurface`). Navigating to Chat with sessions pinned retargets that same element from hover geometry to pinned geometry with no exit/enter gap, while the page morph expands from the card's captured rect.

### Local Coordinate Measurement (No `layoutId`)
- Compute button center Y in local `<nav>` coordinates inside `useLayoutEffect`:
  ```ts
  btn.offsetTop + btn.offsetHeight / 2
  ```
- Seed initial state via deterministic fallback formula matching CSS geometry (`6px` top padding + `36px` button + `18px` gap = `54px` pitch):
  ```ts
  function fallbackDockCenterY(group: DockGroup | null): number {
    const index = group ? DESKTOP_DOCK_ITEMS.findIndex((item) => item.id === group) : 0;
    return 6 + Math.max(0, index) * 54 + 18;
  }
  ```
- Animate with GPU-composited `y` (`transform: translateY(...)`) and `initial={false}` so there is zero frame-1 fly-in and zero viewport projection distortion under ancestor transforms.

---

## 3. Exact Geometry, Optical Centering & Physics

| Constant / Property | Value | Purpose |
| --- | --- | --- |
| Rail width / radius | `50px` / `var(--r-pill)` | Full curved capsule bar |
| Slot size / gap / pitch | `36px` / `18px` / `54px` | Stable hit targets with no lens overlap |
| Nav / strip padding | `6px 0` / `10px 0` | Symmetric `16px` cap clearance around top/bottom icons |
| Flowing lens size / radius | `66×58px` / `19px` | Sculpted glass protrusion (`8px` left/right overhang) |
| Submenu popover gap | `16px` from dock right edge | `8px` breathing room beyond the protruding lens |
| Active anchor size / radius | `36×36px` / `13px` | Matches resting slot bounds |
| Glyph (expanded) | `20px` icon, `y: -6`, `scale: 1.04` | Lifts cleanly above label (`~12.6px` top space) |
| Label (expanded) | `9.5px`, `margin-top: -4px`, `y: 12` | Flex-centered (`~5.1px` gap, `~13.5px` bottom space) |
| `DOCK_FLOW_SPRING` | `{ type: "spring", stiffness: 360, damping: 30, mass: 0.78 }` | Velocity-preserving glide for lens & active anchor |
| `DOCK_GLYPH_SPRING` | `{ type: "spring", stiffness: 400, damping: 30, mass: 0.72 }` | Crisp lift/reveal for icon and label |
| Tint cross-transition | `background 260ms`, `border-color 240ms`, `box-shadow 260ms`, `color 220ms` | Seamless active ↔ hover glass morph |

---

## 4. Dual-Theme Translucent Styling & Accessibility

- **Strictly isolated themes:** Dark tokens apply at base; light overrides live exclusively under `:root[data-theme="light"]`.
  - **Dark active lens:** translucent dark crystal glass gradient (`rgba(255,255,255,0.22)` → `rgba(24,24,24,0.48)` → `rgba(255,255,255,0.14)`), top/bottom specular inset rims, `#f5f5f5` ink.
  - **Light active lens:** translucent smoked obsidian glass gradient (`rgba(30,34,44,0.64)` → `rgba(16,19,27,0.5)` → `rgba(26,30,40,0.62)`), specular inset rims, `#ffffff` ink.
  - **Hovered inactive lens:** lighter frosted glass matching each theme with `var(--ink-primary)` ink.
- **Backdrop-filter ordering:** Always declare `-webkit-backdrop-filter` **before** unprefixed `backdrop-filter` so Vite's CSS minifier retains both properties.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Swap `DOCK_FLOW_SPRING` and `DOCK_GLYPH_SPRING` for `INSTANT_TRANSITION` (`{ duration: 0.12, ease: "easeOut" }`).
- **Reduced transparency / high contrast (`prefers-reduced-transparency: reduce`, `prefers-contrast: more`):** Drop `backdrop-filter` and fall `.rail-dock-lens--active` and `.rail-dock-active-anchor` back to solid `var(--inverse-bg)` with `var(--inverse-ink)` text.

---

## 5. Pitfalls Avoided

- **No per-button fade lenses:** Separate highlighted spans inside each button pop out and back in instead of gliding across the rail.
- **No gap clear timers:** Per-button `onPointerLeave` timers (e.g., `90ms`) still fire during slow pointer sweeps across the `18px` gaps; full-capsule tracking removes the failure mode completely.
- **No `layoutId` in morphing chrome:** Avoids Framer Motion global viewport projection bugs (the same reason submenu segmented controls use `highlightMode="inline"`).
- **No asymmetric top branding on desktop:** Omitting `.icon-strip-top` on the floating desktop dock keeps the capsule balanced and centers the middle icon vertically.
- **No uncentered stage padding:** On desktop chat/home views with a left-only dock, use symmetric `padding-left: 86px; padding-right: 86px;` (and `padding-right: 28px` only when a left side panel is pinned) so centered hero content stays on the true viewport midline.

---

## 6. Reference Implementation Files

- Dock state, `<nav>` pointer tracking, local `offsetTop` sync, and shared motion spans: [LeftRail.tsx](dashboard/src/components/shell/LeftRail.tsx)
- Curved capsule, translucent glass lenses, and optical label styles: [shell.css](dashboard/src/styles/shell.css)
- Reduced-transparency and high-contrast solid fallbacks: [base.css](dashboard/src/styles/base.css)
- Motion helper tokens (`INSTANT_TRANSITION`, `prefersReducedMotion`): [motion.ts](dashboard/src/lib/motion.ts)
- Related hover-submenu & click-expansion effect: [ORIGIN_MORPH_EFFECT.md](ORIGIN_MORPH_EFFECT.md)

---

## 7. Minimal CSS Contract

```css
.left-rail-shell--dock {
  border-radius: var(--r-pill);
  overflow: visible;
}

.icon-strip--dock {
  padding: 10px 0;
  overflow: visible;
}

.icon-strip-nav--dock {
  position: relative;
  gap: 18px;
  padding: 6px 0;
}

.rail-icon-btn--dock {
  z-index: 2;
  background: transparent;
  transition: color 220ms var(--shelf-ease-out), transform 90ms ease-out;
}

.rail-dock-active-anchor {
  position: absolute;
  left: 50%;
  top: 0;
  z-index: 0;
  width: 36px;
  height: 36px;
  margin-left: -18px;
  margin-top: -18px;
  border-radius: 13px;
  pointer-events: none;
}

.rail-dock-lens {
  position: absolute;
  left: 50%;
  top: 0;
  z-index: 1;
  width: 66px;
  height: 58px;
  margin-left: -33px;
  margin-top: -29px;
  border-radius: 19px;
  pointer-events: none;
  -webkit-backdrop-filter: blur(18px) saturate(165%);
  backdrop-filter: blur(18px) saturate(165%);
  transition:
    background 260ms var(--shelf-ease-out),
    border-color 240ms var(--shelf-ease-out),
    box-shadow 260ms var(--shelf-ease-out);
}

.rail-dock-glyph {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  pointer-events: none;
}

.rail-dock-label {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 1;
  margin-left: -29px;
  margin-top: -4px;
  width: 58px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.59375rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.01em;
  white-space: nowrap;
  pointer-events: none;
}
```
