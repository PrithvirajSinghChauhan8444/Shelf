# Agent Development Workflow — Working Notes

Status: working notes for later review (not final policy).
Scope: general development workflow for agent-assisted projects, including solo work. Not Shelf-specific.

## 1. Architecture governance: how rules get enforced

Prose rules (AGENTS.md, guides) are advisory. Anything that must hold consistently has to be an executable check. Apply the pstack principles:

- **Encode lessons in structure** — when a rule is broken or restated, promote it into a lint, script, test, or tripwire instead of adding more text.
- **Build the lever** — build one rerunnable governance runner rather than a manual checklist.
- **Boundary discipline** — validate at boundaries, keep business logic pure.

### Three rule tiers

| Tier | Nature | Examples | Behaviour |
| --- | --- | --- | --- |
| 1. Hard gates | Decidable, deterministic | Import cycles, forbidden dependencies, ownership boundaries, secrets, dead files, size/complexity budgets, no globals | Always fail the commit |
| 2. Tripwires | Deterministic smell signals | File/export/function growth, internal cohesion clusters, import diversity, LCOM/shared-state ratio, new cross-module edges, change coupling, churn | Never fail by themselves — they select files that need review |
| 3. Judgment | Semantic, non-deterministic | "Is this one module or two?", "Is this the wrong abstraction?", "Is this a real lego piece?" | Scoped LLM/human review on tripwire-selected files only |

The rule-as-trigger pattern: the deterministic rule decides **when and what** to inspect; the LLM reviewer decides **whether it is a problem**; the output is a recorded finding/decision, not an automatic pass/fail.

### Signals worth computing for "modules merged into one file"

- File length, exported symbol count, top-level function count crossing thresholds.
- Internal reference graph among the file's functions/classes splitting into two or more low-coupling clusters.
- Import-set diversity across unrelated domains.
- LCOM / shared-state ratio for classes.
- Exported API surface growth in one diff.
- Dependency graph delta (new cross-module edge, new high fan-out file).
- Change coupling (files that always change together).
- Repeated churn on a file without splitting.

### Where to enforce

- **pre-commit (fast, seconds):** Tier 1 always on staged files; Tier 2 computes signals cheaply from AST + diff, cached by content hash. If a tripwire fires, either block-and-require-review or flag-and-defer (default recommendation: flag-and-defer to pre-push/PR).
- **pre-push / PR (tens of seconds to minutes):** full Tier 1 + architecture tests + Tier 3 scoped review with pinned model/prompt, low temperature, cached by file hash. Record decisions.
- **CI (authoritative):** same trigger and review run server-side; branch protection/ruleset requires it. Local hooks are bypassable with `--no-verify`.
- **Scheduled/nightly:** full-repo audit for drift (files that grew under thresholds, emergent cycles, recurring LLM findings that should become rules). Good place for pstack-style multi-model adversarial review.

Do not put always-on LLM review in pre-commit: latency, cost, and nondeterminism make people disable hooks.

### Hook runners

- **lefthook** — single Go binary, fast, parallel, glob-scoped per language, one YAML. Good polyglot default.
- **pre-commit** — Python-based, large hook catalog, isolated environments, `repo: local` for custom scripts. Good alternative.
- **husky + lint-staged** — JS/TS-only projects.
- **Plain `core.hooksPath .githooks` + shell** — zero dependencies, versioned; fine for small setups.

Whatever is chosen, install it from the project bootstrap so fresh clones are guarded.

### Per-language enforcement tools

- **Rust:** `clippy` + `clippy.toml` (`disallowed-types`/`methods`/`macros`, restriction lints `unwrap_used`, `expect_used`, `too_many_lines`, `too_many_arguments`, `cognitive_complexity`), `cargo fmt --check`, `cargo deny`, `cargo machete`, `dylint`, `cargo-modules`.
- **Go:** `golangci-lint` (`depguard`, `gochecknoglobals`, `funlen`, `gocognit`, `cyclop`, `nestif`, `errcheck`, `wrapcheck`, `dupl`, `gosec`), `go-arch-lint`/`arch-go`, `go vet`, `staticcheck`.
- **Python:** `import-linter` (forbidden/layers/independence/acyclic contracts), `ruff` (PLR/C90 complexity, `TID` banned-api, `BLE`, `S`, bandit), `mypy --strict`, `vulture`, `deptry`.
- **TypeScript/React:** `dependency-cruiser` (no-circular, purity rules such as `src/lib` framework-free, no cross-view imports, orphans), `eslint` (complexity/max-depth/max-lines, boundaries, `import/no-cycle`, `@typescript-eslint/no-floating-promises`), `tsc --noEmit`, `knip`.
- **Any language:** `ast-grep` or `semgrep` for banned patterns; `lizard`/per-language for complexity; `jscpd` for duplication; `gitleaks` for secrets.

### Governance of the rules themselves

- **Rule IDs + rationale links.** Every rule is e.g. `R-ARCH-001`; failure output prints the ID, one-line reason, canonical doc anchor, and fix hint.
- **One canonical rule registry** (manifest) consumed by hooks and CI; never duplicate rule lists.
- **Explicit waivers:** checked-in allowlist/waiver file with reason, owner, expiry, or inline ignores with reason. No silent ignore sprawl.
- **Meta-tests:** one fixture per rule that must fail the check, so a future config edit cannot silently disable governance.
- **New rule = check + fixture**, not a new paragraph in agent instructions.
- **pstack role:** `architect`, `interrogate`, `arena` are judgment tools for design/review. They are non-deterministic and should be an advisory/judgment layer, not the only commit gate.
- **Baseline first** when adopting on an existing codebase: run once, record baseline, fail only on new violations.

## 2. Agent pull requests instead of direct commits

### Evidence (2026 research)

- 71.5% of 33,596 agentic PRs merged overall (Codex 82.6%, Cursor 65.2%, Claude Code 59.0%, Devin 53.8%, Copilot 43.0%). [Failed agentic PRs study](https://dl.acm.org/doi/10.1145/3793302.3793579)
- Matched study: 83.8% agent PR acceptance vs 91.0% human; 54.9% of merged agent PRs needed no modification. [On the Use of Agentic Coding](https://dl.acm.org/doi/full/10.1145/3798166)
- Acceptance varies by task: docs/CI/build/chore highest; bug-fix and performance lowest. Larger diffs, more files, and failing CI strongly correlate with rejection. Most common rejection reason is reviewer abandonment, then duplicates, build failures, unwanted features.
- Scale: GitHub reported >17M agent PRs/month by June 2026; ~21% of public PRs.
- Review bottleneck: AI-assisted PRs ~43% larger, wait ~37% longer for first human review, ~33% longer to merge; review time in some telemetry up ~441% at peak adoption; ~55% of merged public PRs had no review by another person. [Lighty](http://lighty.ai/blog/ai-coding-agents-developer-productivity-study), [arXiv: What Will Replace Pull Requests?](https://arxiv.org/html/2610.34933), [Aidealy](https://aidealy.ai/en/research/ai-agent-pull-requests-open-source-study-2026)
- AI-only review underperforms: 45.2% merge rate vs 68.4% for human-only, higher abandonment; AI reviewers approve only ~2–3% of the time; CodeRabbit review comments accepted 36%, rejected 56%. [CRA study](https://dl.acm.org/doi/full/10.1145/3793302.3793614), [CodePulse](https://codepulsehq.com/research/ai-share-of-code-review), [CodeRabbit feedback study](https://arxiv.org/html/2607.03316)
- AI-first triage + human escalation works: Anthropic raised substantive review coverage 16% → 54% with <1% incorrect findings; Astryx routes 30% accept / 55% reject / 14% needs-human; Linear reached 53% of merged PRs without a second human review by Oct 2026 while keeping humans on core/complex changes. [Claude Code review](https://claude.dev/blog/solving-code-review-at-anthropic), [Astryx](https://astryx.atmeta.com/blog/automating-reviews), [Linear](https://linear.app/data/code-review)
- Post-merge churn slightly higher overall (50% vs 42% changed within 7 days) but mostly explained by larger PRs; matched-size projects show little gap.

### What makes it work

| Dimension | Works | Fails |
| --- | --- | --- |
| PR size/scope | Small, single-intent PRs, linked spec/issue, stacked for large work | 1,000+ line mixed PRs, no intent |
| CI | Deterministic checks required before review | Reviewer catching basics |
| Review | Agent first-pass triage + human by risk tier; auto-merge low-risk green PRs | Human reading everything (queue explosion) or AI-only approval on risky code |
| History | Branch/PR per task, squash merge, clean revert, feature flags | Direct pushes to main, tangled commits |
| Duplication | Dedupe against open PRs, ownership, close stale agent PRs | Overlapping agent PRs |
| Concurrency | Worktree/branch per agent, rebase policy, serialize hot files | Parallel agents colliding |
| Security | Least-privilege tokens, no secrets in agent env, branch protection blocks self-approval | Agents with push rights to protected branches |

### Solo-developer adaptation

The speed gain comes from branch/PR isolation, CI gates, evidence, parallel agents, and clean revert — not from peer review that does not exist.

**Risk-tiered merge policy:**

| Tier | Examples | Flow |
| --- | --- | --- |
| Auto | Docs, tests, copy, small lint fixes, dependency-free refactors with green tests | Agent PR → checks + AI review pass → auto-merge (squash); no human attention |
| Timeboxed self-review | Normal features, bug fixes, UI changes | Agent PR → checks green → read evidence summary + risky lines (5–10 min) → merge |
| Deep review | Core/architecture, migrations, security/auth, provider boundaries, hard-to-revert changes | Agent PR → checks + AI review → read diff, run app, second human/agent review |
| Human-only | Secrets, CI config, release/deploy, protected-branch changes | Human owns and merges |

PR as an **automated gate + evidence packet + isolation boundary**, not simulated peer review.

**PR evidence template:** intent + non-goals, linked spec/issue, files/areas touched, verification evidence (failing-before/passing-after tests, commands, logs/screenshots/benchmarks), risk + rollback, open questions / untested areas.

**Solo operating rules:**

- Cap work-in-progress by review capacity, not agent capacity; batch review into fixed windows; close stale PRs early.
- Keep PRs under ~300–400 changed lines, one concern; stacked branches for large work.
- Auto-merge policy must classify by objective signals (paths/modules touched, blast radius, reversibility, migrations/security/deploy/config, dependency changes, test coverage, explicit rules) — never by the agent self-declaring simplicity.
- Auto-merge is earned: start with nothing auto; measure reverts/follow-up fixes; promote change classes gradually; sample-audit auto-merged PRs.
- "No human attention" should still leave a PR/branch record; only trivially mechanical changes (docs, formatting, comments) should skip PR entirely, because local hooks are bypassable while a PR enforces the remote gate.
- Keep protected branch protections so agents cannot self-approve or merge high-risk tiers.
- Connect to architecture governance: commit hooks give fast local feedback; PR CI is the authoritative gate; expensive/judgment review runs on the PR for flagged files only.

## 3. Rules that decrease error rate while writing code

Error reduction is layered by feedback latency and error type.

| Layer | Catches | When | Examples |
| --- | --- | --- | --- |
| Types/compiler strictness | Impossible states, null/shape mismatches, exhaustiveness | While writing | TS `strict` + `noUncheckedIndexedAccess`, Rust type system, Python `mypy --strict`/pyright, typed Go errors |
| Lint + static analysis | Known bug patterns, unsafe APIs, swallowed errors, complexity, dead code | While writing / pre-commit | clippy, ruff, golangci-lint, eslint, ast-grep/semgrep |
| Architecture rules | Wrong dependencies, cycles, boundary leaks, module blobs | While writing / pre-commit | import-linter, dependency-cruiser, go-arch-lint, ArchUnit |
| Code-writing rules/conventions | Ambiguity, inconsistent patterns, duplicated helpers | While writing | Canonical helper, naming, small functions, explicit errors, no fallbacks, test requirement, definition of done |
| Tests | Wrong behavior, regressions, edge cases, contract breaks | Commit / PR | Regression, property-based, contract, integration, architecture tests, fuzzing |
| Metric ratchets | Degraded quality/performance vs base | PR / CI | Complexity, file length, duplication, bundle size, benchmark percentiles, changed-line coverage, mutation score |
| Honest review | Wrong abstraction, missed requirements, subtle logic flaws | PR (fresh-context agent + human by risk tier) | Rubric-driven adversarial review, evidence citations, multi-model panel for high risk |
| Scheduled audits | Drift, flaky tests, stale waivers, emergent cycles | Nightly/weekly | Full mutation run, fuzzing, dependency audit, full-repo architecture review |

### Linting and code-writing rules

- Use language strictness and bug-focused rule categories; avoid rule bloat. Every rule needs an ID, reason, and failure hint.
- High-value project-specific rules: no swallowed errors, no silent fallbacks, no banned APIs, no mutable globals, mandatory error wrapping, no ad-hoc duplicate implementations, canonical helpers.
- For agents: reduce decision space with one canonical pattern, module templates, examples, and a short definition-of-done the agent verifies (tests, lint, typecheck, docs).
- Promote recurring violations from prose to checks.
- Ratchet existing violations with a baseline; fail on new ones.

### Tests ordered by defect-catching value per cost

1. Regression test first for every bug fix (failing test reproduces the bug, then fix).
2. Contract tests at module/service boundaries.
3. Property-based tests for parsers, normalizers, IDs, paths, money/time math.
4. Integration tests for user-visible flows.
5. Architecture tests for imports/cycles/boundaries.
6. Diff-scoped mutation testing as the honest test-quality metric.
7. Fuzzing for untrusted/boundary input.
8. Quarantine flaky tests so failures stay meaningful.

Coverage caveat: line coverage is weak and gameable; prefer changed-line coverage + mutation score on critical modules, not a global coverage target.

### Metric comparisons (ratchets)

Compare PR against base branch; fail on regression, not absolute values:

- Code shape: function length/complexity/depth, file size, duplication, new cycles/wrong-direction imports.
- Tests: changed-line coverage down, mutation score down, new untested branches.
- Performance: benchmark p50/p95, query counts, allocations, bundle/binary size with noise tolerance on same runner.
- UI: screenshot/visual diff for visual changes.
- Dependencies: new dependency not allowlisted, license/advisory issues, dependency count jump.

Baseline + ratchet beats absolute thresholds.

### Honest reviews

- Separate fresh-context reviewer session/agent, not the author reviewing its own diff.
- Rubric + structured output: intent match, correctness, edge cases, error paths, boundary violations, test adequacy, security, performance, operability; line-cited evidence, severity; allow "no findings" with confidence.
- Adversarial mode for risky changes: try to break it, produce failing reproduction/counterexample, verify before reporting. Multi-model panel only at high-risk tier.
- Verify findings before acting; LLM reviewers have false positives and false negatives. Track finding acceptance rate and feed recurring misses into rules/tests/tripwires.
- Human review concentrated by risk using the PR evidence packet.
- Do not ask review to compensate for missing tests, and do not treat green CI as design quality.

### Priority order for lowering error rate

1. Strict types + fast lint at write time.
2. Regression test per bug + contract tests at boundaries.
3. Fresh-context adversarial agent review on every PR.
4. Diff-scoped mutation testing + changed-line coverage ratchets.
5. Architecture/import rules as checks, not prose.
6. Risk-tiered human review + scheduled drift audit.

What does not help: rule-count inflation, 100% coverage targets, LLM review without verification, huge diffs, relying on AGENTS.md alone.

Compounding loop: every escaped bug or accepted review finding becomes a test, a rule, or a tripwire.

## 4. Open points for later review

- Choose concrete hook runner and governance runner layout for a given project.
- Decide tripwire thresholds and scoring formulas per language.
- Decide waiver format and expiry policy.
- Decide which risk-tier signals are mandatory vs configurable per project.
- Decide whether auto-merge uses auto-created PRs only or allows trivial direct commits.
