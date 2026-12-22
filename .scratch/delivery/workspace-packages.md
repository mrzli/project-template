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
- **Status:** integrated, awaiting its review with item 2.
- **Times:** started 2026-12-22 08:57.
- **Commits:** f18ba67, 9c1f3d1.
- **Measurements:** a fork on the session's model, no restarts. Its first run of
  the checks passed.

## 2. Give the tools' tests a limit of 60 seconds

- **Decision:** each of the tools' tests gets 60 seconds instead of Bun's
  default of 5, in the tooling layer's `bin/dev verify` step and `test` script.
  Bun documents only the flag `--timeout`, no `bunfig.toml` key.
- **Footprint:** `verify.ts` and its test, `package.json` and `AGENTS.md` in the
  tooling layer, their copies in `tools/`, the marker, and backlog item 4.
- **Depends on:** item 1, for the marker and the backlog.
- **Status:** in progress, in the main session, since it is a few lines.
- **Times:** started 2026-12-22 08:58.
