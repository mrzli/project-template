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

## 5. Layers that a project takes only one of

- **Decision:** two layers may start the same file, and a project may take only one of
  them. The template finds this from the `starting` lists. `sync.json` gets no new
  field.
  - The check of the layers (`overlapProblems` in `tools/src/layers.ts`) allows a path
    that two layers both start only when no layer needs both, directly or through what it
    requires. So it stays a problem when one of the two requires the other, or when a
    third layer requires both. Every other clash stays a problem as today, such as two
    layers that own a path, or one that owns what another starts.
  - `create` and `add` refuse a project whose layers, with those it has already, start
    the same file, in `layerListProblems` of `tools/src/project-target.ts`, before they
    write anything. The message names the two layers and says that a project takes only
    one of them. One message for each pair, not for each file.
  - `verify-layers`, and the same check in `update-deps`, make as many projects as it
    takes for every layer to be in one. The first takes each layer in turn that fits with
    those taken. Each layer left out gets a further project with only that layer and all
    that it requires, so that the other languages are not built twice. The choice of the
    projects is a pure function with tests. The projects run one after the other, and the
    first failure ends the check. With today's layers it stays one project.
  - The texts that state the rule or describe the check follow: `AGENTS.md`, the README,
    `tools/docs/conventions/project.md`, the texts in `tools/src/commands.ts`, comments.
- **Footprint:** `tools/src/layers.ts`, `project-target.ts`, `template-copy.ts`,
  `run-verify-layers.ts`, `run-update-deps.ts`, `commands.ts` and their tests,
  `AGENTS.md`, `README.md`, `tools/docs/conventions/project.md`.
- **Depends on:** items 1 to 4.
- **Model:** Sonnet, for work across several units whose design is settled here. One agent
  does 5 and 6 in order.
- **Status:** integrated.
- **Commits:** `05f4ad0`, `8b2b1e1`.
- **Times:** started 2026-12-29 22:43, integrated 2026-12-29 22:48, 5 min since 2026-12-29 22:43, with item 6. The implementer ran
  285 seconds for both.
- **Measurements, for both:** Sonnet, 192,944 tokens, no restarts. The first run of the
  checks failed on the format and then lint. Review on Opus: 1 minor, 3 nits, 51 seconds,
  one fix round as suggested.

## 6. The starting page moves into `apps/browser-plain`

- **Decision:** a new layer `layers/apps/browser-plain/` requires `apps/browser` and all
  that it requires, and starts the nine files of `apps/web/`, moved from `apps/browser`
  unchanged. It owns and merges nothing.
  - `apps/browser` starts nothing. It keeps Vite and Playwright in `package.json`, the
    page test package, the program, the compiler options, the checks and the rules. Its
    `verify` passes in a project without any app.
  - The description of `apps/browser` says that it starts no page, and that a project
    takes a layer such as `apps/browser-plain` for one. The description of the new layer
    says that it starts a page without a framework.
  - `browser-app.md` stays in `apps/browser`, with `apps/web/` as its example of an app.
  - The README, `docs/architecture.md`, `AGENTS.md` where needed and
    `.scratch/design/browser-layer.md` follow, also the README's steps for a project that
    takes `apps/browser`. `nereus`, the only project with it, changes nothing.
- **Not in this item:** the layer `apps/browser-react`, and how `add` treats its starting
  page in a project that has apps.
- **Footprint:** `layers/apps/`, `README.md`, `docs/architecture.md`,
  `.scratch/design/browser-layer.md`.
- **Depends on:** item 5.
- **Model:** with item 5.
- **Status:** integrated.
- **Commits:** `29b635b`.
- **Times:** started with item 5.

## 7. `add` leaves a starting app out of a project that has apps

- **Decision:** when `add` brings a layer that starts files in `apps/`, and the project
  has an app of its own already, a `package.json` in a folder of `apps/`, it leaves those
  starting files out and reports each, as it does for the program of `languages/rust` in
  a project with its own `Cargo.toml`. It adds everything else of the layer. It holds for
  `apps/browser-plain` and `apps/browser-react` alike. `create` does not change.
- **Footprint:** `tools/src/starting-packages.ts`, `run-add.ts`, `commands.ts`, their
  tests, the README where it describes `add`.
- **Depends on:** items 5 and 6.
- **Model:** with item 8.
- **Status:** integrated.
- **Commits:** `f661d80`.
- **Times:** started 2026-12-30 01:26, integrated 2026-12-30 01:42, 16 min since 2026-12-30 01:26, with item 8. The implementer ran
  864 seconds for both.
- **Measurements, for both:** Opus, 315,489 tokens, no restarts. The first run of the checks
  failed on a test fixture for item 7 and on lint for item 8. Review on Opus: 2 minor, 5
  nits, 132 seconds. One fix round applied the nits as suggested, and the minor findings,
  both on the backlog, were fixed at the integration.

## 8. The layer `apps/browser-react`

- **Decision:** a new layer `layers/apps/browser-react/`, as `.scratch/design/react-layer.md`
  says under "Agreed". It requires `apps/browser` and all that it requires.
  - It owns `tsconfig.react.base.json`, which extends `tsconfig.browser.base.json` with
    `jsx: react-jsx` and one copy of the types of React and `@js-temporal/polyfill`. It
    owns the React lint rules, in a file of their own beside `.oxlintrc.base.json`, and
    React's rules, in `docs/conventions/shared/browser-react/`.
  - Its merged part of the root `package.json` has the versions, in the `catalog`, of
    what the page needs: React, React Router, Tailwind, their Vite plugins and types, and
    the packages that the controls library requires.
  - It starts `apps/web/`: one app with React, `createBrowserRouter`, Tailwind, the
    library's theme and a control or two, a start page, a page for an unknown address,
    and page tests of both. `vite.config.ts` leaves out `appType` and sets
    `resolve.dedupe`. `src/main.tsx` only starts the app, `src/setup/` is the entry point
    and `src/app/` has the app.
  - The lint rules: `react/rules-of-hooks`, `react/exhaustive-deps`,
    `react/only-export-components` and the plugin's `correctness` and `suspicious` rules,
    without `react/exhaustive-effect-dependencies` and `react/react-in-jsx-scope`. They
    do not report Playwright's `use` in page tests, nor a function passed as a prop.
  - The rules say only what the design record lists, in few lines. They do not say how a
    project loads its data.
  - `verify-layers` then checks two projects, one with each sibling.
- **Footprint:** `layers/apps/browser-react/`, `README.md`, `docs/architecture.md`,
  `.scratch/design/`, tests that list the layers.
- **Depends on:** item 7.
- **Model:** Opus, since how the lint rules reach a project's `.oxlintrc.json` is open.
  One agent does 7 and 8 in order.
- **Status:** integrated. A merged JSON file can now name `lists`, so that a sync adds the
  React lint rules to `extends` in a project's `.oxlintrc.json`.
- **Commits:** `f013899`, `07e3b99`.
- **Times:** started with item 7.

## Dropped

- A plugin that answers the paths of a router and keeps a 404 for a missing script. The
  user dropped it on 2026-12-29: without `appType: 'mpa'`, Vite answers the paths, and
  the page tests fail for an HTML page in place of a script. `nereus` keeps its own.
