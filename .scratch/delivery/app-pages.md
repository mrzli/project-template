# Queue: pages of an app, a glossary, and the place of page-test

From a handoff by `nereus` of 2026-12-26. Branch `app-pages`. This session is the hub of the
effort (skill `coordinate`); the session of `nereus` takes the result with a sync afterward: the main session there,
"Handoff game from personal browser game project". `trading-lab-93` renames its packages.

## 1. A glossary in every project

- Decision: a starting `docs/glossary.md` in `layers/base/`, in the form of the user's `glossary`
  skill: `# Glossary`, one sentence on what the project is (`{{description}}`), `## Terms`, and a fill
  mark for the first terms that says the entry format. Listed under `starting` in `layers/base/sync.json`.
  In `layers/base/AGENTS.md`, after the paragraph on `docs/architecture.md`: "`docs/glossary.md` has
  the project's terms. Use them as it defines them, and update it with each new or renamed one."
  The layer's description, the README's table, its list of starting files and of files with fill
  marks, and `docs/architecture.md` name it too.
- Footprint: `layers/base/`, `README.md`, `docs/architecture.md`, tests that list the base files.
- Model: middle tier, in a chain with 2.
- Status: integrated. Commits 896c788, c930df8, 5f89a4b (the documentation rule), c5bc41a.
- Times: started 2026-12-26 14:50, integrated 2026-12-26 14:54; the implementer ran 3.6 min for 1 and 2.
- Measurements: Sonnet 5.6; no restarts; review by Opus 5.6 for 1 and 2: 0 blocking, 0 major, 3 minor, 2 nits, one fix round; first run of the checks passed; 155k tokens.

## 2. `libs/page-test/` moves to `libs/testing/page-test/`

- Decision: move the package in `layers/apps/browser/` and keep its name. Correct every path to it and
  every relative path in it. The starting `package.json` of `workspaces/typescript` lists `apps/*`,
  `libs/*` and `libs/*/*`. `workspace.md` says how to group the packages in `libs/`: by their role, with
  the group in the package's name, such as `@name/game-rules` in `libs/game/rules/`. A project
  with few packages needs no groups, and `libs/greeting/` stays. The template's own
  `@project-template/page-test` keeps its name. The README says what an existing project changes by
  hand: its `workspaces` list must match `libs/testing/page-test`, and its docs name the new path.
- Footprint: `layers/apps/browser/`, `layers/workspaces/typescript/`, `README.md`,
  `docs/architecture.md`, `.scratch/design/browser-layer.md`.
- Depends on: 1 (same files). Same agent.
- Model: middle tier.
- Status: integrated. Commits 290b2a3, 053b448, 1a6f87e.
- Times and measurements: with 1.

## 3. The package takes its group into its name, and leftovers are deleted by hand

- Decision (user, 2026-12-26): no exception to the naming rule. `@project-template/page-test` becomes
  `@project-template/testing-page-test`, everywhere in the template. `workspace.md` loses the
  exception. A sync does not delete a folder that a layer no longer owns: it is deleted by hand in
  each project, by its agent or a person. The README says so, and that for `apps/browser` the old
  `libs/page-test/` is deleted and the old package name replaced. No change to the sync's code.
- Footprint: `layers/apps/browser/`, `workspace.md`, `README.md`, `docs/architecture.md`,
  `.scratch/design/browser-layer.md`.
- Depends on: 2.
- Model: cheapest tier, a contained rename and docs.
- Status: integrated. Commit ad20616, and the one that fixes the README's text after the review.
- Times: started 2026-12-26 15:02, integrated 2026-12-26 15:05; the implementer ran 1.9 min.
- Measurements: Haiku 5.5; no restarts; first run of the checks passed; 81k tokens. Review by Sonnet:
  0 blocking, 0 major, 1 minor, 1 nit. Second review by Opus 5.6: 0 blocking, 0 major, 2 minor, 2 nits,
  one fix round. Sonnet missed both minor ones: a README sentence that was too broad, and a paragraph
  that separated "So" from its reason.

The Opus review of 3 also covered 5f89a4b and 1a6f87e, without findings in them.

## 4. A package's name is its path below `libs/`, with a check

- Decision (user, 2026-12-26): the name of a package in `libs/`, without its scope, is its whole path
  below `libs/` joined with hyphens, without exceptions: `libs/support/saves/core/` is
  `@name/support-saves-core`. `workspace.md` says so. The Rust rules say the same for a crate, which
  has no scope. The program in `tools/src/typescript/` gets the command `package-names`, a step of its
  own in `tools/checks.json`, which reports every package of the workspace below `libs/` whose name
  differs, with the expected name. It does not check the scope, nor packages outside `libs/`.
  Rust gets only the written rule.
- Footprint: `layers/workspaces/typescript/`, `layers/languages/rust/docs/`, `README.md`,
  `.scratch/design/typescript-layer.md`.
- Depends on: 3.
- Model: middle tier: a small feature with tests, and its docs.
- Status: integrated. Commits 6d9fbcb, f562bcc, c167d39, e28c2df.
- Times: started 2026-12-26 15:08, integrated 2026-12-26 15:12; the implementer ran 3.7 min.
- Measurements: Sonnet 5.6; no restarts; review by Opus: 0 blocking, 0 major, 1 minor, 4 nits, one fix
  round, one nit left; first run of the checks passed; 123k tokens.
- In other projects: `trading-lab` renames its 17 packages in `libs/fe/`, and `nereus` renames
  `support-saves-local-storage` to `support-saves-providers-local-storage`, each before its sync.
  `nereus` has it on its branch `package-name-follows-path`, which starts from `quick-changes`. It asks
  the user whether `quick-changes` goes into its `master` before the sync, which starts from there.
  `trading-lab` works on its branch `rename-fe-packages`. Its Python packages stay as they are (user).

## Not agreed yet

- Whether the base lint rule lets `shared/<folder>` through. It can be readable:
  `"group": ["./**/[!.]*/*", "../**/[!.]*/*", "!../**/shared/*", "../**/shared/*/**"]` gave the right
  result for 20 sample imports. Oxlint documents `group` as gitignore-style, without naming `!`.
- How the check that no page imports another knows the pages.
- The rule for apps with several pages in `browser-app.md`, which waits for the two above.
