# Frontend Rules

Rules for building frontend UI, motion, and interactions in Shelf's dashboard.

## Animation & transition documentation

1. **Every animation or transition gets a co-located MD spec.** Whenever creating or changing an animation or transition, write a markdown document in the same area as the animation code:
   - Shared motion tokens/helpers: a `.md` beside the source module (for example `frontend/dashboard/src/lib/motion.ts` → documented alongside it or in the canonical `frontend/*EFFECT*.md` spec).
   - Component-specific motion: a `.md` in that component's folder, linked from the relevant design/effect spec when it becomes part of the system.
   - Existing canonical specs such as `frontend/FLOWING_DOCK_LENS_EFFECT.md`, `frontend/ORIGIN_MORPH_EFFECT.md`, and `frontend/design.md` count as this documentation and must be updated in the same change as their motion code.

2. **Each spec must be readable in simple steps.** At minimum include:
   - **Feel / timeline:** what the animation should feel like, described as a generalized sequence from start → settle/exit (for example: "appears from trigger → glides to rest → settles with a calm spring; closes by fading and retracting smoothly").
   - **Where applied / when used:** which element or region moves, what triggers it (hover, click, focus, navigation, enter/exit), and when it must not play.
   - **Components using it:** exact component/file paths currently consuming the animation.
   - **Components that can use it:** other components/areas that are valid re-users; note any exclusions or constraints.
   - **Motion tokens/implementation:** token names, durations/springs, reduced-motion and reduced-transparency behavior.

## Shared motion ownership

3. **Create shared animations separately, once.** When the same animation or transition is used across multiple components, define it once as a shared motion token/helper/variant (for example in `src/lib/motion.ts` or a shared motion module) and document it once in its co-located MD spec. Do not copy-paste spring/tween definitions or keyframe logic per component.

4. **Use shared motion only where required.** Shared tokens/helpers must be imported only by the components that actually need them; do not apply a shared animation globally or wire it into unrelated components. Component-only animations stay local to that component and are not promoted to shared tokens until a second real consumer exists.

## Frontend never derives backend behavior

5. **Consume explicit backend state, never infer it.** The frontend must never derive, guess, or reconstruct what the backend is doing or will do. It must not invent backend rules, decisions, state transitions, or outcomes from partial data (for example computing whether a file is indexed/safe/deleted/duplicate, deciding retention/cleanup, or predicting API behavior) and must not implement fallback logic that mimics backend policy.
   - Render only backend-provided fields, statuses, decisions, and explicit error codes from the contract.
   - If the UI needs a state or decision that the backend does not expose, the backend/contract must define and return it first; the frontend then displays it.
   - Any failure or missing state is shown explicitly as returned by the API, never silently derived or replaced.

## Contradictions and collisions

6. **Report logical contradictions before applying.** If a requested animation/transition conflicts with an existing animation, interaction rule, spec, or another requested behavior (for example: a hover surface that must both stay mounted and close on click, or two overlapping motion models), stop before applying it and clearly state:
   - the contradiction/collision,
   - why it exists (which rules/specs/behaviors conflict),
   - the concrete options and a recommendation.
   Do not silently choose one side or bury the conflict in code; wait for a decision when the conflict changes the resulting behavior.
