# Queue: pages of an app, a glossary, and the place of page-test

From a handoff by `nereus` of 2026-12-26. Branch `app-pages`. This session is the hub of the
effort (skill `coordinate`); the session of `nereus` takes the result with a sync afterward.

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
- Status: in progress, started 2026-12-26 14:50.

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
- Status: in progress.

## Not agreed yet

- What a sync does with a folder that a layer no longer owns. Today it leaves the old
  `libs/page-test/`, and `bun install` then fails: "Workspace name … already exists" (tried with Bun
  1.5.0). No project syncs before this is settled.
- Whether the base lint rule lets `shared/<folder>` through. It can be readable:
  `"group": ["./**/[!.]*/*", "../**/[!.]*/*", "!../**/shared/*", "../**/shared/*/**"]` gave the right
  result for 20 sample imports. Oxlint documents `group` as gitignore-style, without naming `!`.
- How the check that no page imports another knows the pages.
- The rule for apps with several pages in `browser-app.md`, which waits for the two above.
