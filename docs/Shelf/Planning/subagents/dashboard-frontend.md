# Subagent: Dashboard Frontend (React)

## Path scope
- `frontend/dashboard/` (`src/`, `tests/`, `vite.config.ts`, `package.json`)
- `frontend/design.md`, `frontend/ORIGIN_MORPH_EFFECT.md`, `frontend/FLOWING_DOCK_LENS_EFFECT.md`

## Owns
- Demo dashboard UI consuming only `/api/v1/*` and `/healthz` via Vite proxy.
- UI, motion, dual-theme isolation, accessibility (`prefers-reduced-motion`, `prefers-reduced-transparency`).
- Shared UI primitives/helpers in `src/components/ui/`, `src/lib/`, `src/state/`.

## Invariants to guard
- Never accesses SQLite, LanceDB, Redis, or provider keys directly.
- Never derives or infers backend state; renders only backend-provided fields and explicit error codes.
- Follows `frontend/design.md` and the effect specs; any animation/transition gets a co-located MD spec.
- Pure modules like `src/lib/appRoutes.ts` stay free of React/DOM side effects; history-aware routing stays in sync.
- Frontend demo must not influence backend decisions.

## Critical triggers
- Proposals that make the frontend infer backend state or duplicate backend policy.
- UI changes violating the design system or missing required motion/effect spec updates.
- New backend fields assumed by the UI that are not in `api/api-contract.md`.
- Animations/changes colliding with existing motion specs (flag contradiction instead of choosing silently).

## Rules
Read `docs/Shelf/Planning/rules/`, especially `frontend.md`, and `AGENTS.md`; report only
critical findings per [`README.md`](README.md).
