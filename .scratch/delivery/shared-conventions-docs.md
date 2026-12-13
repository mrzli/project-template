# Queue: refresh the shared conventions from .meta (documentation.md)

From the handoff
`/tmp/handoff-project-tooling-from-.meta-shared-conventions-refresh.md`:
`.meta`'s `master` commit `1c06e4e` changed
`templates/base/docs/conventions/shared/documentation.md` (a large library
may keep its API and examples on pages under `docs/`; an export change
updates the doc that documents the export).

## 1. Refresh the template's copy and this repository's own copy

- Decision: on branch `shared-conventions-docs`, refresh
  `template/tools/docs/conventions/shared/` from `.meta`'s `master` with
  `bin/dev sync .`, commit it ("Refresh the template's shared conventions
  from .meta"), then sync this repository's own `tools/` copy and marker
  and commit that ("Sync the tooling with project-tooling at <hash>"), as
  in 360f648 and 07b869b. Run `bin/dev verify`. Scope is this repository
  only: other projects are not synced here. Implementer: a fork of the
  main session (small change, no design question).
- Footprint: `template/tools/docs/conventions/shared/documentation.md`,
  `tools/docs/conventions/shared/documentation.md`,
  `tools/project-tooling.json`.
- Depends on: none.
- Status: integrated (fast-forward of `master` after the user's go-ahead;
  the conventions files are agent rules, so not documentation-only). The
  fork committed in the main checkout instead of its worktree; the
  commits held only the intended files.
- Commits: 6af6303, 0ac74dd (written by `bin/dev sync .`, so no
  Co-Authored-By trailer, as in 360f648 and 07b869b).
- Times: started 2026-12-13 03:43, integrated 2026-12-13 03:48, 5 min
  (implementer about 0.5 min, review about 0.3 min).
- Measurements: fork (Opus); no restarts, stalls or takeovers; Opus
  review: no findings; no fix rounds; first verify passed; implementer
  about 72k tokens, review about 45k.

## Finished

Item 1 integrated. Taking the refreshed copy into the other projects
(trading-app, trading-lab, `.meta`) is left to the user.
