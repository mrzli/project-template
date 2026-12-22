# Queue: the browser app layer

## 1. Build `apps/browser`

- **Decision:** slice 1 of `.scratch/design/browser-layer.md`, with its three
  agreed decisions: a browser layer apart from React's, the page check in
  `verify`, and the browser downloaded when it is missing. The layer is general,
  not shaped for a game. Its parts are checked against the trading lab's pages,
  read only.
- **Model:** Opus, since the program's interface, the shared page test package and
  the time limits are left to design.
- **Footprint:** `layers/apps/browser/`, the check of every layer in `tools/src/`
  and its tests, the pinned versions that `update-deps` moves, `README.md`,
  `AGENTS.md`, the design and backlog item 12. Perhaps
  `layers/workspaces/typescript/`, where the new layer needs an opening.
- **Depends on:** nothing.
- **Status:** in progress.
- **Times:** started 2026-12-22 12:25.
