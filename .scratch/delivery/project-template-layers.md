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
- **Status:** integrated.
- **Commits:** d16f8a9, 2f0ed63, 1659fd6, fef3f8e, 4123e3d, 781b2ed, c62f91c, 20cbb0f. 4123e3d pulls the language layers' `sync.json` (conventions folders only) forward from item 4, so item 2's files pass the layer check.
- **Times:** started 2026-12-19 17:23, integrated 2026-12-19 17:49; implementer about 25 min with the rebase and fixes.
- **Measurements:** Opus implementer, no restarts; its Opus review: 0 blocking, 1 major (fixed by the implementer, reviewed again on Opus: fixed), 4 minor (2 fixed, F4 to the user, F5 settled), 7 nits (5 fixed, F7 and F11 left); second review: 1 minor and 2 nits, applied as suggested; first verify on its commits failed by design until the marker moved; about 358,000 tokens. Missed footprint: items 1 and 2 ran in parallel, but item 2's files fail item 1's layer check without a `sync.json`.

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
- **Status:** integrated.
- **Commits:** c74097e, 0ab3add, a94bb1f, 856df5c, 3b0359d, and the rewrap after it.
- **Times:** started 2026-12-19 17:49, integrated 2026-12-19 18:05; implementer about 12 min.
- **Measurements:** Sonnet implementer, no restarts; its Opus review: 0 blocking, 1 major, 4 minor, 5 nits, one fix round; Opus review of the fixes: 1 major (docs not matching a changed hint), 2 minor, 2 nits, fixed on Opus; final Opus review: 2 nits (one rewrap applied, one test left); first verify passed; about 226,000 implementer tokens.

## 4. The language layers (D4)

- **Decision:** the design's "The first layers" for `languages/typescript`
  and `languages/rust`, and "Checks": `tools/checks.json` and `verify`
  running it. The layers' `sync.json` take item 2's conventions; `base`
  owns `shared/base/`; the tooling layer's copy of the TypeScript rules
  replaces its copy of `.meta`'s files, and the check against `.meta` goes.
- **Model:** most capable.
- **Also:** the Rust rules from the split's review (design, "Conventions"), and the Oxlint messages that point to the old conventions path.
- **Depends on:** 1, 2.
- **Status:** integrated; rebased onto 090b700 (only `.scratch/` had moved), verify rerun and passed. The rebase rewrote the commit this repository's marker records; item 6's `add . base` writes a new one.
- **Times:** started 2026-12-19 18:19, integrated 2026-12-19 18:41, 22 min; implementer about 20 min.
- **Measurements:** Opus implementer, no restarts; its Opus review: 0 blocking, 1 major (tooling-only projects lose the general rules; to item 6), 5 minor (2 fixed as suggested, the rest to item 6, the backlog or a question), 3 nits (1 fixed); first verify passed, first real create failed on oxfmt and was fixed; about 317,000 tokens.

## 5. Explicit sources for merged text files (D1d1)

- **Decision:** the design's merged text files: each merged text entry in
  `sync.json` has a `source` field; the layers' `.gitignore` sources become
  `gitignore.lines`; the layer check refuses a layer file named
  `.gitignore`. README and the tools conventions describe it.
- **Model:** middle tier; the decision is settled and the change contained
  to the engine's manifest reading, the layer check and the layers.
- **Footprint:** `tools/src/layers.ts` and its tests, `layers/*/sync.json`,
  the layers' `.gitignore` sources, `README.md`,
  `tools/docs/conventions/project.md`.
- **Depends on:** 4.
- **Status:** in progress on `worktree-agent-ab6cc043faaf1dc30` (44fc5eb to 590551e), reviewed on Opus: 0 blocking, 0 major, 4 minor, 3 nits. The usage limit stopped the work on 2026-12-19 before the last fixes (refresh commit left by a refused self sync, stale copies shipped by a sync without this repository, a test for re-reading the commit, long lines); a new agent resumed them on 2026-12-21.

## 6. Follow-ups from the language layers (D4)

- **Decision:** this repository runs `bin/dev add . base` and fills its new
  `docs/architecture.md` (and any other fill marks `unfilled` lists), so
  `tools/` finds the general rules; enable `clippy::allow_attributes` in
  the Rust layer's lints; `bin/dev sync .` refreshes the tooling layer's copy
  of the TypeScript rules from their source instead of a copy by hand; the
  owned `.oxfmtrc.json` ignores only `tools/checks.json`, not nested files of
  that name; `run-sync` test fixtures use the new conventions paths. Backlog:
  the trading app and the lab add `base` at their next sync; `create` and
  `add` refusing names Cargo rejects with `languages/rust`; an automatic
  check of the Rust layer in verify. 
- **Model:** middle tier, chained after item 5 in one agent.
- **Depends on:** 5 (both change the layers and the engine's checks).
- **Status:** in progress on `worktree-agent-ab6cc043faaf1dc30` (44fc5eb to 590551e), reviewed on Opus: 0 blocking, 0 major, 4 minor, 3 nits. The usage limit stopped the work on 2026-12-19 before the last fixes (refresh commit left by a refused self sync, stale copies shipped by a sync without this repository, a test for re-reading the commit, long lines); a new agent resumed them on 2026-12-21.

## 7. `unsafe_code` denied instead of forbidden (D4b1)

- **Decision:** the Rust layer's lints set `unsafe_code = "deny"`, so one item
  can opt out with `#[expect(unsafe_code, reason = "…")]`. The Rust
  `code-style.md` says so where it now says the lint forbids it, and keeps
  the rules for a project that needs `unsafe`. Then `bin/dev sync .`.
- **Model:** a small change, made in the main session after items 5 and 6
  are integrated, and reviewed by a fresh agent.
- **Footprint:** `layers/languages/rust/Cargo.toml.lines` and
  `layers/languages/rust/docs/conventions/shared/rust/code-style.md`.
- **Depends on:** 5, 6.
- **Status:** agreed.
