# Decision-Making Rules

Discussion is an important part of building Shelf. These rules govern how we
think, decide, and record decisions.

1. **One item / decision at a time.** Finish discussing and settling the current
   item or decision before moving to the next. Do not bundle unrelated open
   questions.

2. **Present options in chat with a recommendation.** When a decision has
   choices, lay out the concrete options, their trade-offs, and a recommended
   pick in the chat (not hidden in tool widgets), so the user can ask follow-ups.

3. **Decisions and documentation only until approved.** During a design/docs
   phase, do not edit product code, schema, or contracts until the docs are
   written and approved. Implementation comes later as its own step.

4. **Play back and confirm.** Restate understanding in plain terms and confirm
   what is settled before building on it; ask about the part that would change
   what gets built rather than guessing.

5. **Record every settled decision.** Settled mechanisms go into the planning
   docs (see [`documentation.md`](documentation.md)). Decisions that cannot be
   taken now are explicitly listed as deferred (see `general.md`), not silently
   dropped.

6. **No hidden assumptions.** If an ambiguity affects the mechanism, stop and
   discuss it; if a choice is obvious/default, state it as a proposal the user
   can correct instead of embedding it silently.

7. **Keep the rules current.** When a working rule is agreed in conversation,
   add or update it in this `rules/` folder in the same pass so future sessions
   don't need to be re-instructed.

8. **Consult module subagents before settling a decision.** One MD file per module
   lives in [`../subagents/`](../subagents/README.md); each guards its module's
   rules, boundaries, and implemented behavior. When a proposal touches a module,
   the orchestrator spawns that module's subagent. Subagents report **only
   critical findings** — a rule contradiction, a conflict with already-implemented
   behavior, or a missing cross-module contract input/output — as a short
   structured verdict; otherwise they stay silent (lazy consensus). Critical
   findings are surfaced to the user with options and a recommendation before the
   decision is recorded. Simple acknowledgements or minor suggestions are never
   reported.

9. **Run subagents in parallel.** All module subagents needed for one discussion
   item are spawned concurrently in one batch, not sequentially, and the
   orchestrator waits for the batch before settling the decision.
