# Queue: what nereus passed on from its web apps

Agreed with the user on 2026-12-29, from a handoff by `nereus`. The user's branch is
`nereus-handoff`.

## 1. Shared compiler options for code that Node runs

- **Decision:** `apps/browser` owns a new root file `tsconfig.node.base.json`, which
  extends `tsconfig.base.json` with `"types": ["node"]` and
  `"allowImportingTsExtensions": true`.
  - Each `tsconfig.json` of the layer that extends `tsconfig.base.json` only to add
    the types of Node extends it instead, and drops its own `types`: `apps/web/`, and
    `libs/testing/page-test/` with its `src/` and `test/unit/`.
  - The two `test/page/` folders keep `tsconfig.browser.base.json` with the types of
    Node, since they need the DOM too.
  - `sync.json`, `browser-app.md` and other text that lists the layer's files name it.
  - It is in `apps/browser`, not `workspaces/typescript`: that layer has no
    `@types/node`, and the lab, which has that layer, owns a file of this name with
    other content, which a sync would overwrite.
- **Why:** `nereus` repeats the first setting in 26 files, 18 of them with the second.
- **Footprint:** `layers/apps/browser/`, `.scratch/design/browser-layer.md`.
- **Depends on:** nothing.
- **Model:** a fork of the session, since it is a few lines in one layer.
- **Status:** integrated.
- **Commits:** `7dfa4a7`, `99ebc9a`.
- **Times:** started 2026-12-29 21:56, integrated 2026-12-29 21:58, 2 min since 2026-12-29 21:56. The implementer ran 52 seconds.
- **Measurements:** a fork on Opus 5.6, 170,037 tokens, no restarts, first run of the
  checks passed. Review on Opus: 1 minor, 1 nit, 37 seconds, one fix round that applied
  the suggested text exactly.
