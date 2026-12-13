# Queue: sync the refreshed shared conventions into the projects

Follows the refresh of `documentation.md` from `.meta` (6af6303, 0ac74dd).
`bin/dev sync --check` lists `.meta`, trading-app and trading-lab as
differing in `tools/docs/conventions/shared/documentation.md` only. The user
chose to sync them now and message their sessions (2026-12-13).

## 1. Sync the three projects

- Decision: from this repository's `master` (8e22133), run
  `bin/dev sync --only .meta,trading-app,trading-lab`. Each project gets a
  branch `sync-project-tooling-6af6303` with its verify passed and a
  commit; a failing project keeps its temporary worktree. Do not merge or
  push anything in the projects. Model: Haiku (cheapest): one fixed
  command, no design question.
- Footprint: none in this repository; sync branches in the three projects.
- Depends on: none.
- Status: in progress.
- Commits: —
- Times: started 2026-12-13 03:50
- Measurements: —

## 2. Message the projects' sessions

- Decision: once item 1 is done, write with the `handoff` skill one message
  per project: a passed sync asks its session to review and fast-forward
  `sync-project-tooling-6af6303` into its main branch under its own rules;
  a failed sync gives the failure and the left worktree's path. Send each to
  the project's live session (`.meta`'s to the mrzli-jslib session that
  sent the refresh handoff); a project with no live session gets a handoff
  file in `/tmp`. Merge nothing from here. Done in the main session.
- Footprint: none in this repository.
- Depends on: 1.
- Status: agreed.
- Commits: none.
- Times: —
- Measurements: —
