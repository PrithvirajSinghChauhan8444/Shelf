# Git Commit & Push Guide for Coding Agents

Every agent creating or rewriting commits in this repository MUST follow this checklist.

---

## 1. Pre-Commit Verification Gate

Before staging or committing, run the checks covering the areas you modified:

- **Rust (`backend/`):**
  ```bash
  cd backend && cargo test --workspace
  ```
- **Go (`backend/services/orchestration/`):**
  ```bash
  cd backend/services/orchestration && go vet ./... && go test ./... && go build -o /dev/null ./cmd/server
  ```
- **Python (`backend/services/retrieval-and-generation/`):**
  ```bash
  cd backend/services/retrieval-and-generation && python3 -m compileall -q app tests && python3 -m unittest discover -s tests -v
  ```
- **Frontend (`frontend/dashboard/`):**
  ```bash
  cd frontend/dashboard && npm test && npm run build
  ```

Do **not** commit if any check fails, unless the user explicitly asks to save work-in-progress.

---

## 2. Safety & Exclusion Rules

Inspect `git status --short` and `git diff` before staging. **Never commit:**
- Secrets or local environment files: `.env`, `.env.*` (except `.env.example`), API keys, credentials, or tokens
- Runtime data and logs: `backend/data/sqlite/*`, `backend/data/lancedb/*`, `backend/data/thumbnail-cache/*`, `backend/data/run/`, `*.db*`, `*.sqlite*`, `*.log`
- Local-only directories: `not_comit/` (including `not_comit/changelog/`) and `frontend/.inspiration/`
- Build/dependency outputs: `node_modules/`, `dist/`, `target/`, `__pycache__/`, `.venv/`
- Unrelated in-progress edits from another active session/editor — leave them unstaged (or rewrite history via plumbing/temporary index without disturbing the working tree).

---

## 3. Logical Commit Grouping & Message Format

Group changes into small, cohesive, domain-scoped commits rather than one giant commit:
- **Repo / ignore / docs:** `chore(gitignore): ...`, `docs(...): ...`
- **Shared contracts:** `feat(shared): ...`
- **Rust services:** `feat(backend): ...` (or `feat(file-monitoring): ...`, `feat(metadata): ...`)
- **Go orchestration:** `feat(orchestration): ...`
- **Python AI pipeline:** `feat(ai): ...`
- **Scripts & runner:** `feat(scripts): ...`
- **Frontend dashboard:** `feat(web): ...`

Use **Conventional Commits**:
```text
<type>(<scope>): <short imperative summary>
```
Common types: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`.

---

## 4. Changelog-Aligned Commit Timestamps

When committing work documented in `not_comit/changelog/YYYY-MM-DD_HH-MM_<slug>.md`:

1. Match each commit's date and time to its corresponding changelog (`YYYY-MM-DD` and `HH-MM`).
2. If changes span multiple days, split them into separate chronological commits per day/feature rather than stamping everything with the current time.
3. Set **both** `GIT_AUTHOR_DATE` and `GIT_COMMITTER_DATE` using ISO-8601 format with timezone offset:
   ```bash
   GIT_AUTHOR_DATE="2027-01-01T02:09:00+05:30" \
   GIT_COMMITTER_DATE="2027-01-01T02:09:00+05:30" \
   git commit -m "docs: rewrite AGENTS.md and frontend/design.md for Shelf"
   ```

---

## 5. Branch, Push & History Rules

- Check `git status -sb` and `git log @{u}..HEAD --oneline` after committing to confirm what is ready to push.
- Do **not** force-push (`git push --force-with-lease`) or rewrite published history unless the user explicitly asks for it.
- Remember that GitHub's contribution graph only counts commits on the repository's default branch (`origin/HEAD`) and dated on or before the current real-world date.
- Always record completed work in `not_comit/changelog/YYYY-MM-DD_HH-MM_<feature-slug>.md` per [`AGENTS.md`](AGENTS.md).
