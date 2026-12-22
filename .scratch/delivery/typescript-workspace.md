# Queue: the TypeScript workspace

Slices 2 and 3 of `.scratch/design/typescript-layer.md`, which holds the
decisions in full. One agent takes both in order.

## 1. The commands install and update packages outside `tools/`

- **Status:** in progress
- **Decision:** the design's section "The template's commands", with the linking
  of libraries for a workspace in `tools/src/bootstrap/`.
- **Footprint:** `tools/src/` (create, add, sync, update-deps, layers, verify),
  `layers/tooling/tools/src/bootstrap/`, their tests, `README.md`, the tools'
  conventions.
- **Depends on:** nothing
- **Model:** Opus, since the interfaces are left to the implementer.
- **Times:** started 2026-12-22 01:35

## 2. The layer `workspaces/typescript`

- **Status:** agreed
- **Decision:** the design's sections "`workspaces/typescript`" and "Lint in
  steps", and `vitest.unit.config.ts` in `languages/typescript`.
- **Footprint:** `layers/workspaces/typescript/`, `layers/languages/typescript/`,
  `layers/tooling/tools/src/checks.ts` for `"prepares"`, `verify-layers`,
  `README.md`, `AGENTS.md`.
- **Depends on:** 1
- **Model:** Opus, in the same agent as item 1.
