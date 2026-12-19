# Queue: the layered project template

The agreed design is `.scratch/design/project-template.md`. Each item's
decision is the design's sections named below; the item lines here add the
split between items. Session topic D.

## 1. The layer engine (D1)

- **Decision:** the design's "Layers" (place, `sync.json`, merged files of
  both kinds, requirements), "The marker file" with its move for existing
  projects and the renamed sync branch, commit message and restart variable,
  and "`add`, `sync` and `update-deps`" for `sync` and `update-deps`.
  `template/` becomes `layers/tooling/`, and a `layers/base/` with its
  `.gitignore` block and starting files (`AGENTS.md`, `README.md`,
  `docs/architecture.md`, `.scratch/backlog.md`) with fill marks. The
  tooling layer keeps its copy of `.meta`'s shared conventions and the check
  against `.meta` until item 4. `init` keeps working on the combined
  `base` and `tooling` layers until item 3 replaces it.
- **Model:** most capable; the engine leaves implementation design open.
- **Footprint:** `template/` to `layers/`, `tools/src`, `tools/test`,
  `README.md`, `AGENTS.md`, `tools/AGENTS.md`, marker files.
- **Depends on:** nothing.
- **Status:** in progress.
- **Times:** started 2026-12-19 17:23.

## 2. The conventions split (D2)

- **Decision:** the design's "Conventions": split `.meta`'s three files by
  scope into new files only, `layers/base/docs/conventions/shared/base/`,
  `layers/languages/typescript/docs/conventions/shared/typescript/`, and new
  Rust rules in `layers/languages/rust/docs/conventions/shared/rust/`, plus a
  `.scratch/` note listing the rules only for libraries, which stay in
  `.meta`. No `sync.json` and no code.
- **Model:** most capable; writing that needs judgment on each rule.
- **Footprint:** those new folders and one `.scratch/` note.
- **Depends on:** nothing.
- **Status:** integrated; the user reviews the text, and four questions are open (Rust case tables, Rust type-parameter names, the Rust lint table, and the Oxlint messages pointing to the old path, for item 4).
- **Commits:** a818023, 2f5c0c8, 0e0449b, b34a56b.
- **Times:** started 2026-12-19 17:23, integrated 2026-12-19 17:33, 10 min; implementer 551 s.
- **Measurements:** Opus implementer, no restarts; its Opus review: 0 blocking, 1 major (left as a question), 7 minor (5 fixed, 2 left as questions), 9 nits (6 fixed, 3 left); 2 fix rounds; `git diff --check` passed first; 130,986 tokens.

## 3. The commands (D3)

- **Decision:** the design's "`create`", "`unfilled`", `add` from
  "`add`, `sync` and `update-deps`", and `bin/dev layers` from "Layers";
  `init` goes. The README documents create, repo create, the layers, the
  listing command, purpose lines, fill marks and create's failure behavior.
- **Model:** middle tier; the design is settled.
- **Depends on:** 1.
- **Status:** agreed.

## 4. The language layers (D4)

- **Decision:** the design's "The first layers" for `languages/typescript`
  and `languages/rust`, and "Checks": `tools/checks.json` and `verify`
  running it. The layers' `sync.json` take item 2's conventions; `base`
  owns `shared/base/`; the tooling layer's copy of the TypeScript rules
  replaces its copy of `.meta`'s files, and the check against `.meta` goes.
- **Model:** most capable.
- **Depends on:** 1, 2.
- **Status:** agreed.
