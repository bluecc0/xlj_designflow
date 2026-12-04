---
name: prod-safe-release
description: >-
  Safely iterate, review PRs or remote master vs local, back up live environment
  state, pull/rebuild/reload production without disrupting active business
  traffic, clean up temporary review worktrees, and roll back immediately on
  failure. Use when asked to review a PR, compare remote master against local,
  modify code on the production host, or execute git pull / rebuild / reload on
  the main production checkout.
---

# Production-Safe Iteration, Review & Release Runbook

The primary `master` checkout (`D:\design-tool`) serves live production traffic with `uvicorn --reload --reload-dir backend`. Follow these rules strictly so business operations are never disrupted and every release is instantly reversible.

## Hard Guardrails

1. **Never edit code directly in the production checkout (`D:\design-tool`).**
2. **Never run `git pull`, `rebuild`, or `reload` on production without first:**
   - checking active business traffic/tasks, and
   - creating a verified pre-update backup snapshot.
3. **Never copy `jobs.db` with plain `Copy-Item` while SQLite WAL is active** — always use SQLite's online `.backup()` API so the backup is crash-consistent.
4. **PR review discipline**:
   - Post disputed findings, risks, or change requests directly as comments on the PR (e.g., via `gh pr comment` / `gh pr review`), not only in local chat.
   - Any temporary worktree created to review or test a PR MUST be removed once the PR is approved, merged, or closed.
5. **Paid reproduction tests must use a dedicated test identity**, never the affected business user's account or quota. Use an isolated database, intercept paid image execution by default, and label simulated receipts explicitly. An authorized continuation of the user's real task is a delivery, not a reproduction test; keep the two separate.

---

## Workflow A: Iterating on Code in the Current Environment

When asked to fix a bug or iterate on a feature while working on the production host:

1. **Create or switch to an isolated copy** (Orca worktree or `git worktree add <path> -b <branch> origin/master`). Confirm `pwd` is NOT the live production directory (`D:\design-tool`).
2. **Edit & build in the isolated copy**:
   - Rebuild frontend if `frontend/src/*.jsx` changed: `cd frontend && <venv-python> build.py`.
   - Rebuild canvas if `editor-canvas/src/` changed: `cd editor-canvas && npm run build`.
3. **Self-check & test** using the primary worktree's `.venv` Python (`<main-worktree>\.venv\Scripts\python.exe -m unittest ...`).
   - Do not rely on bare system `python` if it lacks dependencies.
   - Note any pre-existing failures caused by missing `.env` in isolated worktrees separately from real regressions.
4. **Commit & push/merge** to `origin/master` from the isolated worktree.
5. Only then execute **Workflow C** to safely update the main production checkout.

---

## Workflow B: Reviewing PRs or Remote `origin/master` vs Local

1. Run `git fetch origin`.
2. Run `git worktree list` and compare `master..origin/master` and `origin/master..master` (or the PR base/head refs). Do not assume `HEAD` is local `master` when inside a review worktree.
3. When reviewing `origin/master` against local production, inspect the production checkout's working tree:
   - `git -C <master-dir> status -sb`
   - `git -C <master-dir> diff --ignore-cr-at-eol --stat`
   - Separate pure LF/CRLF noise from real local modifications and flag any dirty tracked files that collide with incoming commits (e.g., `frontend/index.html`, `frontend/compiled/app-*.js`, `editor-canvas/dist/**`).
4. Audit the code diff, verify frontend/canvas bundle parity, check producer/consumer regex & sanitizer symmetry, and run relevant unit tests via `<main-worktree>\.venv\Scripts\python.exe`.
5. **For PR review tasks**:
   - If there are disputed points, regressions, or edge-case bugs, post them directly as PR comments (e.g., `gh pr comment <pr> --body ...` or `gh pr review <pr> ...`) with file/line references and concrete reproduction details.
   - Once the PR is approved and merged or closed, **clean up any temporary worktree** created for reviewing/testing it:
     - `git worktree remove <temp-worktree-path>`
     - `git worktree prune`
     - Remove any temporary local review branch if no longer needed.

---

## Workflow C: Safe Production `git pull` / Rebuild / Reload

### Step 1 — Pre-Flight & Active Workload Check

1. Check `/health` (`curl -s http://localhost:8000/health`) to confirm current baseline status.
2. Inspect active running workloads in `jobs.db` (e.g., `running` turns/jobs) and confirm with the user if live tasks are in progress before touching `backend/` (since `--reload` restarts uvicorn immediately when `backend/` changes).
3. Verify the target commits (`git -C <master-dir> log --oneline master..origin/master`) have already been reviewed and tested in an isolated worktree.

### Step 2 — Mandatory Pre-Update Backup Snapshot

Create a timestamped backup directory:
`D:\design-tool-backups\pre-<short-tag>-<YYYYMMDD-HHMMSS>\`

Save all of the following before modifying anything in `<master-dir>`:
1. **Git state**:
   - `git -C <master-dir> rev-parse HEAD` -> `head.txt`
   - `git -C <master-dir> status --short` -> `status.txt`
   - `git -C <master-dir> diff` (if non-empty) -> `local.patch`
2. **Database (online consistent backup)**:
   - Use `<main-worktree>\.venv\Scripts\python.exe` with `sqlite3.connect(...).backup(...)` to back up `jobs.db` safely without locking/corrupting active WAL transactions.
3. **Built UI assets**:
   - Copy `frontend/index.html`, `frontend/compiled/`, and `editor-canvas/dist/` into the backup folder (`frontend/`, `canvas-dist/`).
4. Verify backup files exist and are non-empty before proceeding.

### Step 3 — Safe Pull & Minimal-Impact Update

1. If `git -C <master-dir> diff --ignore-cr-at-eol --stat` shows **only** CRLF-dirty tracked files colliding with the incoming commit, reset only those CRLF-only files (`git -C <master-dir> checkout -- <files>`). If real local edits exist, STOP and confirm with the user.
2. Pull fast-forward only: `git -C <master-dir> pull --ff-only origin master`.
3. Prefer already-committed, pre-built `frontend/compiled/` and `editor-canvas/dist/` from `origin/master` so production does not need an in-place rebuild.
   - If a rebuild is unavoidable, build/verify in an isolated worktree first or stage outputs before swapping.
4. Wait for reload/startup (if `backend/` changed, uvicorn `--reload` reloads automatically; only restart the process explicitly if dependencies changed or reload did not recover).

### Step 4 — Post-Update Verification

1. Verify `curl -s http://localhost:8000/health` returns healthy.
2. Verify the served `/ui` references the expected `frontend/compiled/app-*.js` bundle and returns HTTP 200.
3. Check logs / recent error responses to confirm zero startup or import errors.

---

## Workflow D: Instant Rollback

If health check, UI loading, or business flows fail after an update:

1. Reset code to the backed-up commit:
   `git -C <master-dir> reset --hard <prev-HEAD-from-head.txt>`
2. Restore built UI assets (`frontend/index.html`, `frontend/compiled/`, `editor-canvas/dist/`) from the backup folder if they were rebuilt locally.
3. Restore `jobs.db` from the backup **only if** a schema/data migration corrupted state (stop the server first before replacing `jobs.db` + removing stale `-wal`/`-shm` files, then restart).
4. Re-verify `http://localhost:8000/health` and `/ui`, and report the failure cause and rollback confirmation to the user.
