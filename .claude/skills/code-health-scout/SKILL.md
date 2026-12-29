---
name: code-health-scout
description: Run Super 6's daily code-health scout — runs the read-only review pipeline, writes a one-page plain-English report to a known file, and skips findings the last run already covered. Drafts only; never edits source, commits, or ships.
---

# Code Health Scout

One well-scoped job that is safe to run unattended. It produces a report a tired human can check at a glance in ~30 seconds. It does NOT fix, commit, open a PR, or edit source — the report is a draft for the human.

## Standing rules
- **Drafts only, never ship.** This run writes exactly two files (today's report + the state file) and stops.
- **No stalling on questions.** The scope below is fully specified. If a finding is genuinely ambiguous, write it under "Open questions" in the report — don't guess, don't block the run.

## State
- State file: `.claude/scout/state.json`
  ```json
  { "lastRun": "YYYY-MM-DD" | null, "openFindings": [ { "id", "area", "file", "sev", "firstSeen", "note" } ] }
  ```
- If it's missing or `lastRun` is `null`, this is the first run — nothing to skip yet.

## Steps
1. Read `.claude/scout/state.json`. Collect the existing `openFindings` ids + files — these are what you carry forward, not re-report as new.
2. Run the review pipeline **read-only, test-writer off**:
   - Invoke the `super6-review-pipeline` agent (via the Agent tool) with this scope, verbatim:
     "Scheduled daily code-health scout. Run ui-theme-auditor, socket-contract-reviewer, and engine-logic-reviewer. Do NOT run test-writer — keep the pass light and side-effect-free. This is a full sweep; if the state file below shows recent open findings, check those first. The scope is fully specified, so do not ask clarifying questions — proceed."
   - Also paste the current `state.json` `openFindings` list into that prompt so the reviewers know what's already open.
   - If the pipeline agent is unavailable, run the three reviewers directly in that same order.
3. Normalize each finding to a stable `id` = `<area>:<short-slug>` (slug = kebab-case of the core issue, ~6 words or fewer). Match ids against the state file:
   - id already in `openFindings` → **still open** (keep its `firstSeen`).
   - new id → **new**.
   - a carried-forward id that no longer appears → **resolved**.
4. Write the report to `.claude/scout/report-<today>.md` (today = run date), in this exact one-page shape:
   ```
   # Super 6 code-health scout — <date>

   ## At a glance
   - <n> new · <m> still open · <k> resolved since <lastRun>

   ## New
   - [<sev>] <area> — <file:line> — <one plain sentence> → <one-line fix>

   ## Still open (since <lastRun>)
   - [<sev>] <area> — <file> — <one-line note> (open since <firstSeen>)

   ## Resolved
   - <area> — <what cleared>; "none" if none

   ## Open questions
   - <anything a human must decide>; "none" if none
   ```
5. Overwrite `.claude/scout/state.json`:
   - `lastRun` = today.
   - `openFindings` = every finding that is new OR still open (drop the resolved ones).
6. Stop. Do not commit, do not open a PR, do not edit source.

## Tone
Plain English, no jargon, no filler. Each finding must be actionable in one read: one sentence, the suggested fix on the same line after the arrow.
