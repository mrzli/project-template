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

## 2. `collectProblems()` for programs outside the page tests

- **Decision:** the package `@project-template/testing-page-test` gets a second entry
  in its `exports`, `./collect-problems`, for `src/collect-problems.ts`.
  - That file holds `collectProblems()` and its private helpers, moved from
    `src/page-problems.ts`. It imports only types, so Node loads it as it is, and a
    comment in it says so.
  - `unexpectedProblems()` and `missingProblems()`, which compare problems with what a
    test expects, stay in `src/page-problems.ts` and out of the entry.
  - `exports` becomes an object with `.` and `./collect-problems`. The main entry stays
    as it is, and does not export the function too, so there is one way to get it.
  - A unit test runs Node on the package's entry by its name and checks that the
    function is there.
  - "Page tests" in `browser-app.md` says in a line or two that a program outside the
    tests uses it, with a browser context.
- **Why:** the main entry imports files without extensions, which Node cannot load, and
  the program in `nereus` that needs the function runs in Node.
- **Footprint:** `layers/apps/browser/libs/testing/page-test/`, `browser-app.md`.
- **Depends on:** item 1.
- **Model:** a fork of the session, since it is a small change in one package.
- **Status:** integrated.
- **Commits:** `00eedef`, `70b0767`.
- **Times:** started 2026-12-29 22:20, integrated 2026-12-29 22:22, 2 min since 2026-12-29 22:20. The implementer ran 44 seconds.
- **Measurements:** a fork on Opus 5.6, 187,338 tokens, no restarts, first run of the
  checks passed. Review on Opus: 2 nits, 34 seconds, one fix round that applied the
  suggested text exactly.

## 3. A development server of the project's own

- **Decision:** "Looking at a page" in `browser-app.md` says to use the server that the
  project's `AGENTS.md` names for this, and otherwise `serve`. The points below step 1
  are about `serve` only, and the text makes that clear. Opening the page, looking at
  it and stopping a server that the agent started stay the same for both. No setting
  and no change of `serve` itself.
- **Why:** the server of `nereus` serves all its apps and saves files, so its
  `AGENTS.md` has to contradict the shared rules. `serve` is always there as the
  fallback, since the same layer owns it and this document.
- **Rejected:** a setting that makes `serve` start the project's server, since each such
  server has its own options.
- **Footprint:** `browser-app.md` of `apps/browser`.
- **Depends on:** item 2.
- **Model:** a fork of the session, since it is a few lines in one file.
- **Status:** integrated.
- **Commits:** `f78e358`, `06e256b`.
- **Times:** started 2026-12-29 22:26, integrated 2026-12-29 22:27, 1 min since 2026-12-29 22:26. The implementer ran 30 seconds.
- **Measurements:** a fork on Opus 5.6, 193,704 tokens, no restarts, first run of the
  checks passed. Review on Opus: 1 nit, 23 seconds, one fix round that applied the
  suggested text exactly.

## 4. One page per app

- **Decision:** the section "An app with several pages" of `browser-app.md` goes, whole.
  In its place, "An app" gets a point that says:
  "An app has one HTML page, apart from one that the app itself shows, such as in a
  frame. What needs a page of its own, with another purpose or other dependencies,
  becomes an app of its own in `apps/`, and what both use goes into `libs/`."
  Text elsewhere that relies on the section, if any, follows. The check of imports and
  its tests stay as they are, since they work for any folders.
- **Why:** the section was written for `nereus` on 2026-12-26, when its four apps were
  pages of one. It has split them since, and no project on the template uses the layout.
- **Footprint:** `browser-app.md` of `apps/browser`.
- **Depends on:** item 3.
- **Model:** a fork of the session, since it is a small change in one file.
- **Status:** integrated. The review added that the views of a router are one page.
- **Commits:** `377f2e5`, `21961fb`.
- **Times:** started 2026-12-29 22:33, integrated 2026-12-29 22:34, 1 min since 2026-12-29 22:33. The implementer ran 34 seconds.
- **Measurements:** a fork on Opus 5.6, 211,889 tokens, no restarts, first run of the
  checks passed. Review on Opus: 1 minor, one fix round that applied the suggested text
  exactly.

## Dropped

- A plugin that answers the paths of a router and keeps a 404 for a missing script. The
  user dropped it on 2026-12-29: without `appType: 'mpa'`, Vite answers the paths, and
  the page tests fail for an HTML page in place of a script. `nereus` keeps its own.
