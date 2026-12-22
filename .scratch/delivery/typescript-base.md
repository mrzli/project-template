# Queue: the TypeScript base files

The first slice of `.scratch/design/typescript-layer.md`.

## 1. Base files for TypeScript, used by `tools/`

- **Status:** integrated
- **Decision:** `languages/typescript` owns `tsconfig.base.json` and
  `.oxlintrc.base.json`, as the design describes them. The `tooling` layer owns
  copies in `tools/`, kept equal by the same mechanism as the copy of the rules
  (`LAYER_COPIES`), extended from folders to files. `tools/tsconfig.json` and
  `tools/.oxlintrc.json` extend the copies and hold only what differs. No lint
  rule or compiler option that `tools/` has today gets weaker, apart from
  differences that the implementer reports. A test in the template fails when
  an override of the extending Oxlint file no longer wins over the base file's,
  for a rule that the base sets by path. `vitest.unit.config.ts` waits for the
  slice that uses it. The two nits in the backlog's item 4 on
  `documentation.md` are fixed in a commit of their own.
- **Footprint:** `layers/languages/typescript/`, `layers/tooling/`,
  `tools/src/layer-copies.ts` and its users and tests, `README.md`, `AGENTS.md`,
  the tools' conventions.
- **Depends on:** nothing
- **Model:** Opus, since the split between base and extending file leaves design
  details open.
- **Times:** started 2026-12-22 01:25, integrated 2026-12-22 01:34
- **Commits:** d2b93d0 to d0a225b, and the rewrap after them.
- **Measurements:** Opus, no restarts. The first run of the required checks
  passed. Its review: 0 blocking, 1 major, 1 minor, 1 nit, one fix round. The
  main session then turned off two JSDoc checks, as agreed before. That review:
  1 nit.
