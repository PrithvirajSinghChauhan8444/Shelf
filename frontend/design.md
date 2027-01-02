---
name: Shelf Local Library Workspace
description: Dual-theme local-first media and document library combining pure neutral obsidian (dark, default) and luminous daylight porcelain glass (light) with whisper-quiet tonal surfaces, solid vivid kind badges, edge-to-edge stage layout, floating glass dock lens, and Apple-inspired spring motion.
source_reference: Me2 Everyday Workspace DESIGN.md (external reference used at creation; this file is now canonical for Shelf)
local_inspiration: frontend/.inspiration/ (gitignored, ideas only)
companion_specs:
  - frontend/ORIGIN_MORPH_EFFECT.md
  - frontend/FLOWING_DOCK_LENS_EFFECT.md
themes:
  default: dark
  options: [light, dark, system]
  storage_key: shelf_theme_preference
colors:
  dark:
    canvas: "#000000"
    ground: "#000000"
    rail: "#090909"
    surface: "#131313"
    surface_elevated: "#191919"
    item: "#1c1c1c"
    hover: "#252525"
    active_subtle: "#222222"
    border: "rgba(255, 255, 255, 0.06)"
    border_subtle: "rgba(255, 255, 255, 0.045)"
    border_strong: "rgba(255, 255, 255, 0.12)"
    ink_primary: "#f5f5f5"
    ink_secondary: "#c8c8c8"
    ink_muted: "#a8a8a8"
    inverse_bg: "#f2f2f2"
    inverse_ink: "#111111"
    focus_accent: "#6b93ff"
    safe: "#1fd17a"
    review: "#a259ff"
    risk: "#ff6b6b"
  light:
    canvas: "#eef2f8"
    ground: "#f3f5f9"
    rail: "#eef1f6"
    surface: "#ffffff"
    surface_elevated: "#ffffff"
    item: "#eaedf3"
    hover: "#e2e6ee"
    active_subtle: "#e6e9f1"
    border: "rgba(15, 23, 42, 0.06)"
    border_subtle: "rgba(15, 23, 42, 0.045)"
    border_strong: "rgba(15, 23, 42, 0.12)"
    ink_primary: "#14171f"
    ink_secondary: "#545b68"
    ink_muted: "#646b78"
    inverse_bg: "#14171f"
    inverse_ink: "#ffffff"
    focus_accent: "#5b4ae6"
    safe: "#116b45"
    safe_bg: "#e6f6ee"
    review: "#9a5d07"
    review_bg: "#fef3dc"
    risk: "#a62626"
    risk_bg: "#fdeceb"
  kind_badges:
    photo: "#116b45"
    video: "#2f62e6"
    document: "#0f8a8a"
    audio: "#7c4fd1"
    link: "#c94b8c"
    other: "#4a4a4a"
typography:
  display:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Figtree, -apple-system, BlinkMacSystemFont, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.015em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
  frame: "24px"
  pill: "9999px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "20px"
  s6: "24px"
  s8: "32px"
---

# Shelf Frontend — Design System (`design.md`)

> Canonical design specification for **Shelf** — a local-first, LLM-powered platform for Photos, Documents, Audio, and Video. Derived from the preferred UI reference (*Me2 Everyday Workspace*) and extended with Shelf's live interaction specs ([`ORIGIN_MORPH_EFFECT.md`](ORIGIN_MORPH_EFFECT.md) and [`FLOWING_DOCK_LENS_EFFECT.md`](FLOWING_DOCK_LENS_EFFECT.md)). Every surface, toggle, border, background, interaction, and animation strictly follows `/apple-design` and `/apple-style`.

---

## Standing Instructions (Saved Verbatim)

> **1. Inspiration folder policy:**
>
> ```text
> @[frontend/.inspiration]
> this foldewr will not be comitted
> this folder contains the design inspiration and ideas not the actual references
> firly i want you to analyze them and rename them accordingly
> create an design.md and save my this instrucion into it for later
> ```

> **2. Apple design & style mandate:**
>
> ```text
> /apple-design /apple-style using these skills you have to make any ui and ux, animationn, interaction . toggels , bg , borders, anything
> ```

> **3. Reference design system:**
>
> ```text
> the the other design.md is my design.md file form othe project whose ui is what i prefer
> refer it and create yours design.md
> ```

### Non-Negotiable Rules
1. **Do not commit `frontend/.inspiration/`.** It is gitignored and holds inspiration/ideas only — never pixel-for-pixel references.
2. **Preserve the aesthetic north star** (pure neutral `#000000` dark obsidian + porcelain daylight glass light mode, Restrained Signal Rule, Color-the-Content-Not-the-Cards, Fill-the-Stage width rule, tonal separation over heavy box outlines).
3. **Every UI/UX surface, toggle, border, background, interaction, and animation MUST follow `/apple-design` and `/apple-style`** (adopt the physical craft and motion discipline, never Apple branding or logos).
4. **Never leak unrelated project routes** (e.g., Mascot Lab, Evals, Daemons, `/history`, Inbox chores) into Shelf — translate only the shared visual language, layout craft, and interaction quality.

---

## 1. Visual Philosophy & Core Rules

- **Color-the-Content, Not-the-Cards:** Cards, rails, panels, and table rows stay **strictly neutral**. Real thumbnails (photos, video frames, PDFs, audio covers), solid vivid file-type kind badges, semantic status pills, and timeline event blocks carry the color.
- **Tonal Separation Over Box Outlines:** Separate surfaces using subtle tonal steps (`#000000` → `#131313` → `#191919` → `#1c1c1c` in dark; `#f3f5f9` → `#ffffff` → `#eaedf3` in light) and whisper-quiet `rgba` hairlines (`0.06` standard, `0.045` subtle, `0.12` strong) — never loud box borders around every nested card.
- **The Restrained Signal Rule:** Saturated semantic colors (emerald, amber/violet, rose) appear strictly on status badges, privacy indicators, unread/alive dots, and safety/cleanup confirmations — never as decorative chrome, pastel card fills, or neon glows.
- **Inverse Primary Actions:** Primary CTAs and active navigation rows invert polarity cleanly: **solid `#f2f2f2` white with `#111111` ink in Dark mode**, **solid `#14171f` obsidian with `#ffffff` ink in Light mode**.
- **Plain, Utility-First Tone:** Dense file-manager clarity — plain everyday labels ahead of hashes/paths/model IDs, `tabular-nums` counts, truncation over wrapping, no marketing hero, no tag spam, no emoji/mascot avatars in file rows.
- **Local-First Transparency:** Always distinguish what stays local (`local`), what may use cloud APIs (`cloud_allowed`), and what is excluded (`excluded`), with calm inline badges and audit views.

---

## 2. Dual-Theme Architecture (Strictly Isolated)

Persist preference (`light` | `dark` | `system`) in `localStorage` under `shelf_theme_preference` (`src/lib/theme.ts`), and resolve pre-paint on `document.documentElement.dataset.theme`.

**Isolation rule:** Dark tokens live in `:root, :root:not([data-theme="light"])`; light overrides live strictly under `:root[data-theme="light"]`. Never let a token edit in one theme bleed into the other.

### Dark Mode — Pure Neutral Obsidian (Default)
- **Canvas / page ground:** `#000000` (pure black)
- **Rail:** `#090909`
- **Cards / surfaces:** `#131313` (`--surface`), `#191919` (`--surface-elevated` — opaque morph/peek cards)
- **Item wells / inputs:** `#1c1c1c` (`--item`), `#252525` (`--hover`), `#222222` (`--active-subtle`)
- **Glass chrome:** `rgba(20, 20, 20, 0.82)` (`--surface-glass`), `rgba(22, 22, 22, 0.94)` (`--surface-glass-strong`), `rgba(12, 12, 12, 0.78)` (`--surface-toolbar`), specular edge `rgba(255, 255, 255, 0.06)`, blur `blur(22px) saturate(160%)`
- **Hairlines:** `rgba(255, 255, 255, 0.06)` (standard), `rgba(255, 255, 255, 0.045)` (subtle), `rgba(255, 255, 255, 0.12)` (strong)
- **Ink:** `#f5f5f5` (primary), `#c8c8c8` (secondary), `#a8a8a8` (muted)
- **Inverse primary button / active nav:** `#f2f2f2` fill / `#111111` ink (hover `#ffffff`)
- **Focus accent:** Vivid blue `#6b93ff` (no purple iris in dark mode)
- **Semantic state:** Safe Emerald `#1fd17a`, Review Violet `#a259ff` (replaces amber/yellow in dark chrome), Risk Rose `#ff6b6b`
- **Explicitly banned in dark mode:** Blue-gray slate tokens (`#0b0d10`, `#0b0d12`, `#11161c`, `#12151c`, `#161d26`, `#171b24`, `#1b202b`, `#252b37`, `#37404f`), purple iris (`#8b7cf6`), neon gradients, pastel blocks, yellow/orange chrome.

### Light Mode — Daylight Glass Porcelain
- **Ambient canvas:** Cool alabaster `#eef2f8` → `#f5f7fb` with soft radial skylight pools; ground `#f3f5f9`; rail `#eef1f6`
- **Cards / surfaces:** `#ffffff` (`--surface` / `--surface-elevated`), `#eaedf3` (`--item`), `#e2e6ee` (`--hover`), `#e6e9f1` (`--active-subtle`)
- **Glass chrome:** `rgba(255, 255, 255, 0.8)` (`--surface-glass`), `rgba(255, 255, 255, 0.94)` (`--surface-glass-strong`), `rgba(243, 245, 249, 0.78)` (`--surface-toolbar`), specular edge `rgba(255, 255, 255, 0.96)`, blur `blur(26px) saturate(175%)`
- **Hairlines:** `rgba(15, 23, 42, 0.06)` (standard), `rgba(15, 23, 42, 0.045)` (subtle), `rgba(15, 23, 42, 0.12)` (strong)
- **Ink:** `#14171f` (primary), `#545b68` (secondary), `#646b78` (muted)
- **Inverse primary button / active nav:** `#14171f` obsidian fill / `#ffffff` ink (hover `#222836`)
- **Focus accent:** Iris Focus `#5b4ae6`
- **Semantic state:** Safe Emerald `#116b45` on `#e6f6ee`, Review Amber `#9a5d07` on `#fef3dc`, Risk Rose `#a62626` on `#fdeceb`

### Vivid Kind Badges (Solid Fills, White Glyphs — No Gradients/Pastels/Yellow)
Canonical tokens in `src/styles/tokens.css` and `src/components/ui/KindBadge.tsx`:
- **Photo (`image`):** `#116b45` (emerald)
- **Video (`video`):** `#2f62e6` (blue)
- **Document (`document`):** `#0f8a8a` (teal)
- **Audio (`audio`):** `#7c4fd1` (purple)
- **Smart Link (`link`):** `#c94b8c` (pink)
- **Other (`other`):** `#4a4a4a` (neutral charcoal)

### Radial Theme Switch & Placement
- Clicking the theme toggle (`transitionThemePreference` in `src/lib/theme.ts`) anchors a GPU-composited **circular `clip-path` View Transitions reveal** (`540ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) expanding from the clicked control's center (`recordThemeOriginFromElement`).
- Falls back to a calm `280ms` color/surface cross-fade (`data-theme-transition="fade"`) when View Transitions are unsupported or under `prefers-reduced-motion: reduce`.
- Expose `Light` / `Dark` / `System` in both the dock's **Settings** hover submenu and **Settings → Appearance & Theme**.

---

## 3. Typography

- **Display & Body:** `Figtree` (`@fontsource/figtree`) with fallback `-apple-system, BlinkMacSystemFont, system-ui, sans-serif` and `font-optical-sizing: auto`.
- **Mono:** `JetBrains Mono` (`@fontsource/jetbrains-mono`) — strictly for BLAKE3 file hashes, raw paths, model IDs, job IDs, and API keys.
- **Numerals:** `font-variant-numeric: tabular-nums` (`.tabular`) on every file count, size, timestamp, search score, percentage, and latency figure.
- **Scale & optical tracking:**
  - **Display:** `600`, `2rem`, line-height `1.2`, tracking `-0.02em`
  - **Headline (`h1`):** `600`, `1.5rem`, line-height `1.25`, tracking `-0.015em`
  - **Title (`h2`):** `600`, `1rem`, line-height `1.35`, tracking `-0.01em`
  - **Body:** `400`, `0.875rem`, line-height `1.55` (prose capped at `68ch`)
  - **Label (`.label-sm`):** `500`, `0.75rem`, line-height `1.3`, tracking `0.015em`
  - **Mono (`.mono`):** `400`, `0.75rem`, line-height `1.4`
- Spacing scales in `rem`/`em` so user font-size preferences never break layout.

---

## 4. Layout, Width Rule, Routing & Shapes

### Edge-to-Edge Full-Page Workspace with Floating Glass Dock
- The workspace shell (`.workspace-outer` / `.workspace-shell`) runs **edge-to-edge** (`height: 100dvh`, `border-radius: 0`, `border: 0`, `background: var(--ground)`) — no outer bezel gutters wasting screen real estate.
- **Floating Left Capsule Dock (`.desktop-rail` / `.left-rail-shell--dock`):** Vertically centered on the left (`left: 16px; top: 50%; transform: translateY(-50%); z-index: 70`), `50px` wide, `border-radius: var(--r-pill)`, frosted glass with specular `1px` edge, containing the 5 grouped primary navigation icons (`Library`, `Search`, `Chat`, `Manage`, `Settings`). The brand mark is omitted on desktop so the middle `Chat` home icon sits at the exact vertical center of both the capsule and viewport.
- **Center Stage (`flex-1`):** Full-width main workspace stage hosting the active view. On centered Chat/Home views with a left-only dock, apply symmetric `padding-left: 86px; padding-right: 86px` so hero content stays on the true viewport midline (drop symmetric right padding only when a left side panel is pinned).
- **Inspector / Preview Dialog:** File details open in a crisp solid neutral `PreviewDialog` (`24px` radius, **no `backdrop-filter`** inside large preview dialogs).
- **Mobile (`<1024px`):** Navigation collapses cleanly into a slide-over drawer accessible from the translucent top header.

### Width Rule — Fill the Stage
- Page content **must fill the entire width of the center stage** (`w-full`) with consistent edge padding (`20px 28px 36px` desktop, `16px 14px 28px` mobile).
- **Never** wrap entire workspace pages or data views in `mx-auto max-w-*` containers that leave dead side gutters on wide screens.
- Reserve `max-width` + centering strictly for prose (`68ch`), dialogs, short forms, the centered Chat composer, and empty-state copy.

### History-Aware Routing & Deep Linking
Managed canonically by `src/lib/appRoutes.ts` and `src/state/WorkspaceContext.tsx`:
- `/` (`chat` home), `/chat/:sessionId` (session deep link), `/library`, `/search`, `/timeline`, `/links`, `/manage`, `/settings`.
- Aliases (`/home`, `/chat`, `/index.html`) and legacy split paths (`/curation`, `/trash`) normalize via `replaceState` to canonical paths.
- Legacy `#/...` hash URLs migrate cleanly to real paths via `replaceState` while preserving standard `#anchor` fragments.
- Vite dev/preview serves `index.html` SPA fallback for all deep links.

### Shapes (Continuous Squircle / Rounded Hierarchy)
- `8px` (`--r-sm`): inline buttons, checkboxes, icon chips
- `12px` (`--r-md`): nav rows, inputs, dropdown triggers, toggle tracks
- `16px` (`--r-lg`): cards, file tiles, inset panels
- `22px` (`--r-xl`): floating search/ask composer, toolbars
- `24px` (`--r-frame`): preview dialogs & modal frames
- `9999px` (`--r-pill`): floating dock capsule, status badges, filter/mode chips, primary CTAs, segmented capsules

### Elevation & Scroll Chrome
- Shadows stay subtle and are reserved for floating overlays and hover separation (`--shadow-card`, `--shadow-composer`, `--shadow-card-hover`, `--shadow-popover`, `--shadow-dialog`).
- Use soft scroll edge masks (`--edge-mask-top`, `--edge-mask-surface`) rather than hard dividing rules where scrolled content passes beneath sticky headers or toolbars.
- **No stacked light-on-light translucency:** Never layer a light translucent glass surface directly over another.

---

## 5. Motion, Interactions & Toggles (`/apple-design` + `/apple-style`)

All motion uses spring physics with a physical settle — **nothing linear, no generic plain fades on floating surfaces**.

### Canonical Spring & Easing Tokens (`src/lib/motion.ts` & `LeftRail.tsx`)
| Token | Role | Spec |
| --- | --- | --- |
| `--shelf-ease-calm` | Calm opacity/color/border moves | `cubic-bezier(0.4, 0, 0.6, 1)` |
| `--shelf-ease-out` | Crisp smooth exits & glass tints | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `SPRING_SMOOTH` | Default surfaces, cards, views | `{ type: "spring", bounce: 0, duration: 0.38 }` |
| `SPRING_SNAPPY` | Buttons, tabs, segmented controls, checkboxes | `{ type: "spring", bounce: 0, duration: 0.24 }` |
| `SPRING_LAYOUT` | Popovers, menus, confirmation pops | `{ type: "spring", bounce: 0.14, duration: 0.32 }` |
| `SPRING_BOUNCY` | Momentum/flick releases, toggles, ticks | `{ type: "spring", bounce: 0.2, duration: 0.36 }` |
| `SPRING_GRAPH` | Smart Links direct-manipulation spring settle | `{ type: "spring", stiffness: 560, damping: 30, mass: 0.9 }` |
| `SPRING_PEEK` | Origin-Morph hover pop-ups & drop-ups | `{ type: "spring", bounce: 0.08, duration: 0.56 }` |
| `SPRING_POPOVER` | Smooth hover-popup open (dock submenus, sessions card) | `{ type: "spring", bounce: 0, duration: 0.42 }` |
| `SPRING_POPOVER_EXIT` | Smooth hover-popup close/retract | `{ type: "spring", bounce: 0, duration: 0.32 }` |
| `SPRING_MORPH` | Live destination page `.route-morph-frame` expansion | `{ type: "spring", bounce: 0, duration: 0.68 }` |
| `DOCK_FLOW_SPRING` | Shared floating dock glass lens & active anchor | `{ type: "spring", stiffness: 360, damping: 30, mass: 0.78 }` |
| `DOCK_GLYPH_SPRING` | Dock icon lift & micro label reveal | `{ type: "spring", stiffness: 400, damping: 30, mass: 0.72 }` |
| `INSTANT_TRANSITION` | Reduced-motion fallback | `{ duration: 0.12, ease: "easeOut" }` |

### Mandatory Interaction Behaviors
- **Instant pointer-down response:** Never wait for `click`/release. Scale buttons to `0.96` (`.pressable`), large tiles to `0.985` (`.pressable-tile`), and calendar day cells to `0.93` + `0.6px` press blur on pointer-down with snappy release.
- **Toggles, ticks & segmented capsules:** Segmented controls, switches, and checkboxes use spring-driven sliding indicators. Inside morphing or transformed popovers, pass `highlightMode="inline"` instead of Framer Motion `layoutId` to avoid viewport projection distortion.
- **Glass & popover materialization:** Popovers, menus, and command palettes enter from their trigger corner animating `blur(20px → 0)` + `scale(0.94 → 1)` + opacity together (`glassPanelVariants`), exiting slightly faster (`blur(14px)`, `scale(0.96)`). Always declare **`-webkit-backdrop-filter` before unprefixed `backdrop-filter`** so Vite 8's CSS minifier keeps both in production builds, and clear inline `filter` to `none` after arrival when Chromium needs frosted compositing.
- **Portalled dropdowns & tooltips:** Custom selects/menus portal to `document.body`, support full keyboard navigation, and reverse smoothly when reopened mid-close. Hover tooltips portal `6px` from anchors (`tooltipVariants`) — **never use native `title` tooltips**.
- **Direct manipulation & interruptibility:** Never lock input during transitions. Pan/zoom/drag tracks 1:1 via Pointer Events + `setPointerCapture` with live-velocity spring settle using `project(v, 0.998)` and `rubberband(overshoot, dim, 0.55)`.
- **Compositor-first performance:** Animate `transform` and `opacity` (and explicit box dimensions only during `.route-morph-frame` responsive reflow); avoid unnecessary `will-change`.

### Flowing Dock Lens (Desktop Navbar)
Full spec: [`FLOWING_DOCK_LENS_EFFECT.md`](FLOWING_DOCK_LENS_EFFECT.md).
- Render **one shared active anchor** (`.rail-dock-active-anchor`, `36×36px`) on the selected route at rest, and **one shared protruding translucent glass lens** (`.rail-dock-lens`, `66×58px`, `r: 19px`) that appears **only while hovering** the dock or an engaged hover submenu — never on the selected page at rest.
- Track pointer events on the full `.icon-strip--dock` capsule via closest-button vertical center (`pickClosestDockItem`) so moving across the `18px` gaps and capsule caps never triggers dip-back or dead hover zones.
- Measure positions via local `offsetTop + offsetHeight / 2` (never `layoutId`), animating with `DOCK_FLOW_SPRING` and `initial={false}`.

### Origin-Morph Popovers, Drop-Ups & Live-Page Expansion
Full spec: [`ORIGIN_MORPH_EFFECT.md`](ORIGIN_MORPH_EFFECT.md).
- **Opaque from frame 1:** Use solid `--surface-elevated` (`#191919` dark / `#ffffff` light) on arising cards and solid `--ground` on `.route-morph-frame` — no skeletons, no delayed text fades, no translucent bleed while moving.
- **Active-page hover guard:** Never show a peek widget pop-up for the page the user is already on; moving onto the active icon immediately clears pending/open previews.
- **Hover intent gating:** Dock hover previews wait for `110ms` dwell (`HOVER_INTENT_DWELL_MS`) with `6px` movement tolerance (`HOVER_INTENT_MOVE_TOLERANCE_PX`) before committing, so fast sweeps do not cascade the lens/label/submenu. Committed actions (click, keyboard focus, active route) stay instant. Close grace remains `140ms` (`NAV_HOVER_CLOSE_DELAY_MS`). Hover popup open uses critically damped `SPRING_POPOVER` and close uses `SPRING_POPOVER_EXIT` with a `200ms` opacity fade — never CSS `transition-delay` or an abrupt collapse.
- **Hover-out-only dismissal for passive exits:** Merely hovering does not close an open submenu; moving the pointer out retracts it. Selecting a dock item or any destination inside a submenu/folder flyout dismisses the hover popover immediately without waiting for hover-out, so the live page expands from the captured popover rect unobstructed. Escape and outside pointerdown also close it.
- **Sequential hover transitions:** Switching between dock icons or nested folder flyouts waits for the previous popover's exit animation to finish (`onExitComplete`) before mounting the next one, so exit and enter morphs never collide.
- **Reusable surfaces:** `OriginMorphPopover` for dock submenus & folder/session flyouts (using `ResizeObserver` on a single live node); `OriginMorphDropUp` for the Chat retrieval-mode selector (with scroll-wheel cycling and `clearAboveRef` composer clearance).
- **Live-page expansion:** Clicking a non-active route or preview card closes the card immediately and mounts the **real** destination page inside `.route-morph-frame` (`z-index: 60`, below the `z-index: 70` dock), animating `left`, `top`, `width`, `height`, and `borderRadius` on `SPRING_MORPH` with exact `main.stage-scroll` padding parity and an `850ms` safety timer. Secondary chrome such as pinned chat sessions is one continuously mounted `SessionsSurface` that morphs from hover geometry to pinned geometry alongside the page expansion.

### Pending Delete & Inline Undo
Destructive file/session removals use `usePendingDeletes.ts` (`PENDING_DELETE_DURATION_MS = 6000`), `PendingDeleteMosaic.tsx` (`usePixelDeleteCanvas.ts` + `pixelDelete.ts`), and `PendingDeleteOverlay.tsx`: the complete card or row shakes while a canvas overlay sweeps pixel blocks diagonally from the thumbnail’s top-left corner (or the row’s left edge), fading blocks in from the sampled preview and darkening them to solid black (no blur) with a stationary non-blocking inline Undo pill; the black pixel cells burst apart during the final ~680ms before removal commits. Undo immediately stops the shake and overlay, then runs a fast (~360ms) smooth reverse sweep that retreats the black pixels and fades any remaining blocks back to crisp high resolution.

### Mandatory Accessibility Fallbacks
- `@media (prefers-reduced-motion: reduce)`: clamp transitions to `120ms` opacity/color fades; disable press scaling, springs, alive pulses, and delete shake (use `springOrInstant()` in JS); render static serene compositions in `AsciiShelfBackdrop`.
- `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)`: drop all `backdrop-filter` / `-webkit-backdrop-filter`, switch glass tokens to solid theme surfaces, strengthen borders (`#555555` dark / `#b8c0ce` light), and fall dock active lenses/anchors back to solid `--inverse-bg` / `--inverse-ink`.

---

## 6. Signature Shelf Route Patterns

- **Chat Home (`/` & `/chat/:sessionId`):** Shelf's landing workspace with centered composer, `OriginMorphDropUp` mode selector (`Hybrid | Text | Semantic` with scroll-to-cycle), starter prompts, pinned sessions panel, and selectable full-bleed `AsciiShelfBackdrop` scenes (`koi_pond`, `creative_morph`, `falling_leaves`, `particle_silk`, `botanical`, `none`). Whenever an animated backdrop is active on the empty hero state, apply `.chat-stage--glass` frosted glassmorphism (`rgba(16,18,22,0.36)` dark / `rgba(255,255,255,0.42)` light with specular inner rims and reduced-transparency solid fallback).
- **Library (`/library`):** Full-height neutral file browser with collapsible folder/tag filters, count chips, pill sort/type controls, sliding `Grid | List` toggle, lazy-loaded thumbnails with vivid solid `KindBadge` overlays, hover preview cards (`FileHoverCard`), and solid neutral `PreviewDialog`.
- **Search (`/search`):** Scoped search bar with `Hybrid | Text | Semantic` capsule, collapsible faceted filter column with tabular counts, and clean result rows showing thumbnails/kind badges, matched snippets, `mono` paths, and tabular scores.
- **Timeline (`/timeline`):** Chronological day wall paired with a vertically synced activity heatmap, magnetic dated scrollbar, inverse-filled selected date, focus-accent today outline, and dense day pop-ups (`scale(0.93)` press + `0.6px` blur).
- **Smart Links (`/links`):** Full-width subtle dot-grid canvas (`--dot-grid`) with neutral rich media preview nodes, Bezier connectors, autofit + cached positions, wheel zoom, 1:1 Pointer Event pan/drag with `SPRING_GRAPH` settle, and a floating translucent bottom toolbar.
- **Manage (`/manage`):** Single page merging curation and Trash with no entry submenu — the dock's Manage hover is a glanceable widget, not navigation choices. Curation uses an aligned two-column card grid with equal row heights: a combined Storage overview card (indexed total, reclaimable/local-only stats, segmented kind bar, concentric kind/local rings, legend, and Watched folders at the bottom), Review queue, Insights, and Pipeline & audit. Trash is presented below as a separate Library-style file-card grid inside a risk-coded tonal section, with restore actions and inline type-to-confirm permanent delete so growing Trash wraps naturally down the page and never mixes with Curation.
- **Settings (`/settings`):** Watched Folders management (`WatchedFoldersSection`), monitoring rules (`MonitoringRulesCard` — debounce, pending-deletion TTL, ignore patterns, symlink/hidden toggles), `Appearance & Theme` (`Light | Dark | System`), Hero Backdrop scene picker, and data-source switch (`Live | Preview`).
- **Global Chrome:** `AgentDock` (floating contextual assistant trigger) and `CommandPalette` (`⌘K` quick jump with glass materialization).

---

## 7. Do's and Don'ts

### Do
- Fill the available center stage width (`w-full`) on every workspace view and table.
- Keep plain everyday labels ahead of hashes, paths, or model IDs, and use `tabular-nums` on every number.
- Keep dark (`:root:not([data-theme="light"])`) and light (`:root[data-theme="light"]`) overrides strictly isolated.
- Declare `-webkit-backdrop-filter` before unprefixed `backdrop-filter` in every CSS rule using blur.
- Use parent `<nav>` pointer tracking and local `offsetTop` math for floating dock lenses.
- Use portalled custom dropdowns and tooltips — never native `title` tooltips.
- Preserve `prefers-reduced-motion`, `prefers-reduced-transparency`, and `prefers-contrast` fallbacks for both themes.

### Don't
- Don't reintroduce blue-gray dark tokens (`#0b0d10`, `#11161c`, `#161d26`, `#0b0d12`, `#12151c`), purple iris in dark mode, neon glows, pastel card tints, or orange/yellow UI chrome.
- Don't wrap entire workspace views in `mx-auto max-w-*` containers.
- Don't use `backdrop-filter` inside large media preview dialogs (`PreviewDialog`).
- Don't use `layoutId` inside morphing/transformed popovers or the floating dock rail — use `highlightMode="inline"` or local `offsetTop` coords.
- Don't use skeleton placeholders, delayed text reveals, or translucent ghosts inside Origin-Morph hover/page expansions.
- Don't show the widget peek pop-up when hovering the page you are already on.
- Don't use linear transitions, plain opacity fades on floating popovers, or blocking modals for inline confirmations.
- Don't use emoji/mascot avatars in file rows or tag spam.
- Don't commit `frontend/.inspiration/`.

---

## 8. Local Inspiration Index (`frontend/.inspiration/`, Gitignored)

All 7 reference images are renamed and ordered by relevance (ideas only, never literal references):

| # | File | Fit | Ideas Borrowed |
| --- | --- | --- | --- |
| 01 | `01-dark-knowledge-base-folder-browser.jpg` | Primary | Slim icon rail, `Folders \| Tags` tree with connector lines & counts, peeking folder cards |
| 02 | `02-dark-node-graph-smart-links-canvas.jpg` | Primary | Smart Links dot-grid canvas, embedded sidebar AI indexing card, floating toolbar |
| 03 | `03-obsidian-comparison-analytics-filter-panel.jpg` | Primary | Faceted filter column, Favorites / Saved views, hairline stat grids, dot-matrix charts |
| 04 | `04-dark-file-manager-storage-overview.jpg` | Supporting | Watched-folder usage bars, `Recent / Starred / Trash` IA, storage donut (ignore upsell card) |
| 05 | `05-dark-calendar-timeline-schedule-ui.jpg` | Supporting | Mini-month jumper, scoped search (`All ▾`), theme toggle in rail |
| 06 | `06-dark-bento-analytics-dashboard-mint.jpg` | Selective | Hatched inactive bars, segmented gauge, concentric category rings (avoid white inset card) |
| 07 | `07-dark-data-table-kpi-banners-dashboard.jpg` | Selective | Compact 4-ring summary row, sortable paginated table, muted insight strips (avoid neon) |

---

## 9. Implementation Map & Current Status

The dashboard now implements the design system across modular files under `frontend/dashboard/src/`:

- **Styles:** `styles/tokens.css`, `styles/base.css`, `styles/shell.css`, `styles/components.css`, `styles/views.css`, `styles/manage.css`, `styles/manage-tiles.css`, `styles/manage-trash.css`, `styles/chat.css` (all themes isolated, Figtree + JetBrains Mono self-hosted via `@fontsource`).
- **Core libs & state:** `lib/theme.ts`, `lib/motion.ts`, `lib/appRoutes.ts`, `lib/usePendingDeletes.ts`, `lib/useAgentChat.ts`, `lib/api.ts`, `state/WorkspaceContext.tsx`.
- **Shell & motion components:** `components/shell/LeftRail.tsx`, `OriginMorphPopover.tsx`, `DockSubmenus.tsx`, `SessionsSubmenu.tsx`, `PinnedSessionsPanel.tsx`, `PreviewDialog.tsx`, `CommandPalette.tsx`, `AgentDock.tsx`.
- **UI primitives:** `components/ui/{BrandMark,ConfirmCard,Dropdown,FileHoverCard,KindBadge,OriginMorphDropUp,PendingDeleteOverlay,SegmentedControl,StatusBadge,Switch,ThemeToggle,Tooltip}.tsx`.
- **Views & backdrops:** `components/views/{Chat,Library,Search,Timeline,SmartLinks,Manage,Settings}View.tsx`, `components/views/manage/*` (bento tiles and separate Trash rail), `components/chat/AsciiShelfBackdrop.tsx`, and `components/chat/asciiScenes/*`.
- **Current notes:**
  - The dashboard supports both `live` (Go orchestration API) and `preview` data modes while backend endpoints remain scaffolded.
  - `components/shell/NavMorphPortal.tsx` is currently unused (superseded by `OriginMorphPopover.tsx` + `DockSubmenus.tsx`) and can be removed when cleaning up shell code.
