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
- **Not included:** a time limit for the tools' tests, which the user has not
  decided.
- **Footprint:** `workspace.ts`, `index.ts` and `test/bootstrap/workspace.test.ts`
  in the tooling layer, their copies in `tools/`, the marker, and backlog item 4.
- **Depends on:** nothing.
- **Status:** in progress, by a fork of the main session.
- **Times:** started 2026-12-22 08:57.
