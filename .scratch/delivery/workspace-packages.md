# Queue: the workspace's packages

## 1. Export the finder of a workspace's packages

- **Decision:** `layers/tooling/tools/src/bootstrap/workspace.ts` gets one
  function, `workspacePackageFolders`, that returns the folders of a Bun
  workspace's packages, relative to the root package, or the problem that kept
  it from finding them. It holds what `linkWorkspaceLibraries` does today to
  find them: the patterns, the refusal of a pattern outside the root, the listing
  through Git, and leaving out a package whose `package.json` the checkout has
  deleted. `linkWorkspaceLibraries` uses it, with the same behavior and problem
  texts as now. `bootstrap/index.ts` exports it with the types a caller needs, so
  that a project's own tools, such as the lab's, need no finder of their own. It
  takes only the effects it uses.
- **Footprint:** `workspace.ts`, `index.ts` and `test/bootstrap/workspace.test.ts`
  in the tooling layer, their copies in `tools/`, the marker, and backlog item 4.
- **Depends on:** nothing.
- **Status:** integrated.
- **Times:** started 2026-12-22 08:57.
- **Commits:** f18ba67, 9c1f3d1, and 84bba1b with the fixes of the review.
- **Measurements:** a fork on the session's model, no restarts. Its first run of
  the checks passed. The review, by Opus for both items, found 2 minor and 1 nit
  here, fixed in one round.

## 2. Give the tools' tests a limit of 60 seconds

- **Decision:** each of the tools' tests gets 60 seconds instead of Bun's
  default of 5, in the tooling layer's `bin/dev verify` step and `test` script.
  Bun documents only the flag `--timeout`, no `bunfig.toml` key.
- **Footprint:** `verify.ts` and its test, `package.json` and `AGENTS.md` in the
  tooling layer, their copies in `tools/`, the marker, and backlog item 4.
- **Depends on:** item 1, for the marker and the backlog.
- **Status:** integrated. Built in the main session, since it is a few lines.
- **Times:** started 2026-12-22 08:58. Both items were integrated 2026-12-22 09:01.
- **Commits:** ff498a4, 5417221, 84bba1b, 28d1dff, 6bb9b08.
- **Measurements:** the review found 1 blocking (this repository's own
  `verify.ts`, a starting file that a sync leaves alone, kept the old limit) and
  1 minor, fixed in one round. A second review by the same reviewer found
  nothing.
