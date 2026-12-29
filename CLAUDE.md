# Super 6

Real-time multiplayer card game. pnpm monorepo at the repo root; the UI work lives in `packages/client`.

## Standing rules (apply to every run, scheduled or not)
- **Drafts only, never ship.** A background or scheduled run writes its report and stops. It does not commit, open a PR, push, or deploy. The human reviews and decides.
- **If something is unclear, ask — unless the scope is already fully specified.** An explicitly-specified scope (like the code-health scout) should proceed without stalling; write anything ambiguous under "Open questions" instead of guessing.

## Folder map
- `packages/client` — React 18 + Vite + Tailwind UI. Theme tokens are CSS custom properties in `src/index.css` (`:root` = dark default, `html[data-theme='light']` = light), mapped into `tailwind.config.js` via the `rgb(var(--…))` pattern.
- `packages/engine` — pure game logic (rules, validation, bot, deck). Tested with Vitest.
- `packages/server` — socket.io real-time game server.
- `packages/shared` — shared constants, messages, and types (the server↔client contract).

## Automation
- **Code-health scout** (`.claude/skills/code-health-scout/`) — the daily scheduled pass. Runs the read-only review pipeline (`super6-review-pipeline` → ui-theme-auditor, socket-contract-reviewer, engine-logic-reviewer; test-writer off), writes a one-page report to `.claude/scout/report-<date>.md`, and tracks what's still open in `.claude/scout/state.json` so repeat runs skip already-reported findings. Drafts only.
- **Builder team** (`.claude/agents/`) — resolves open scout findings end-to-end, chained by HANDOFF blocks:
  - `theme-fixer` (tokens/CSS/a11y in `packages/client`), `engine-fixer` (rules/bot in `packages/engine`), `contract-fixer` (socket.io two-sided contract across `shared`/`server`/`client`). Each stays in its lane, runs its own build/tests, emits a `## HANDOFF`.
  - `super6-fix-pipeline` — the orchestrator: reads `.claude/scout/state.json` + the newest report, triages findings into lanes, dispatches the fixers, then hands to `pr-shipper`.
  - `pr-shipper` — the only agent that touches git: `git checkout -b` → `git add <files>` → `git commit` (Co-Authored-By line) → `git push -u` → `gh pr create --draft`. Drafts only, never merges/force-pushes/skips hooks.
  - Specialists not yet wired into the flow: `docs-sync` (keeps the design doc honest after a theme pass), `perf-auditor` (card/animation + re-render performance, read-only).
- **Scheduled build** — a weekly task runs `super6-fix-pipeline` to clear the open scout backlog into one draft PR for the human to merge.
