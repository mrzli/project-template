# Queue: the TypeScript workspace

Slices 2 and 3 of `.scratch/design/typescript-layer.md`, which holds the
decisions in full. One agent takes both in order.

## 1. The commands install and update packages outside `tools/`

- **Status:** integrated
- **Decision:** the design's section "The template's commands", with the linking
  of libraries for a workspace in `tools/src/bootstrap/`.
- **Footprint:** `tools/src/` (create, add, sync, update-deps, layers, verify),
  `layers/tooling/tools/src/bootstrap/`, their tests, `README.md`, the tools'
  conventions.
- **Depends on:** nothing
- **Model:** Opus, since the interfaces are left to the implementer.
- **Times:** started 2026-12-22 01:35, integrated 2026-12-22 02:18 with item 2
- **Measurements:** Opus, no restarts. The first run of the required checks
  passed. Review: 0 blocking, 1 major, 6 minor, 3 nits, one fix round.

## 2. The layer `workspaces/typescript`

- **Status:** integrated
- **Decision:** the design's sections "`workspaces/typescript`" and "Lint in
  steps", and `vitest.unit.config.ts` in `languages/typescript`.
- **Footprint:** `layers/workspaces/typescript/`, `layers/languages/typescript/`,
  `layers/tooling/tools/src/checks.ts` for `"prepares"`, `verify-layers`,
  `README.md`, `AGENTS.md`.
- **Depends on:** 1
- **Model:** Opus, in the same agent as item 1.
- **Times:** integrated 2026-12-22 02:18. The agent ran 40 minutes for both items, and then
  once more for the change below.
- **Measurements:** Opus, no restarts. The first run of the required checks
  passed. Review: 0 blocking, 0 major, 6 minor, 5 nits, two nits declined. The
  review of its fixes: 1 major, 1 minor, 3 nits, all fixed. Then the type check
  was tightened to the nearest `tsconfig.json`, a choice of the main session.
  Review: 1 minor, 3 nits, all fixed.
