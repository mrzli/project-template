# Backlog

## 2. A `languages/python` layer

Python's conventions, configuration, checks for `tools/checks.json`, and
skeleton, built when the trading lab joins the template. The design is in
`.scratch/design/project-template.md`.

## 3. A `languages/cpp` layer

C++'s conventions, configuration, checks for `tools/checks.json`, and
skeleton, built when the trading app joins the template.

## 4. Review the trading app and the trading lab, and bring them up to date

Review both projects against the template and bring them up to date with it.
The order agreed on 2026-12-21: `trading-data` first, then the lab, and the app
at any time. The review also decides whether they take a layer for their main
language: Python (item 2) or TypeScript for the lab, C++ (item 3) for the app.
Both have the `base` and `tooling` layers since 2026-12-22. The switch to
`trading-data` finished by 2026-12-23, so nothing blocks the app's full review.

`.scratch/investigations/trading-lab-fit.md` says what the lab needs and which
layers its files justify. Of the decisions it lists, the first four, which
layers, where tests go, how strict the lint is and the line width, are settled
below.

Agreed on 2026-12-21:

- `languages/typescript` holds what every TypeScript project needs, with
  Vitest. A `react` layer on top holds what pages need. There is no back-end
  layer, since it would be empty today.
- The lab's TypeScript tests and stories move into test folders, as the shared
  rule says, when the lab takes `languages/typescript`.
- The lab takes the libraries' strict lint rules, a few at a time, with two
  changes for every project, which are in the shared rules: a one-letter name
  is allowed where it is clear, and full JSDoc is required only in a package
  that other repositories use. The base file in `languages/typescript` leaves
  out Oxlint's `jsdoc/require-param`, `require-property`, `require-returns` and
  `require-yields`, and the libraries keep them.
- Lines are at most 100 characters in every project. The lab's files are
  reformatted once, when it takes `languages/typescript` and no other branch is
  open there.

`.scratch/design/typescript-layer.md` has the design: `languages/typescript`
for what all TypeScript code shares, and a new `workspaces/typescript` for a
monorepo, both agreed and built. The lab took them on 2026-12-22, with every
lint rule on. The React layer is left. It waits until the user plans a second
React project on the template: raise it then, before that project is created or
takes the template. Until then the lab is the only project on the template that
would use it. `flashcards-fe` uses React too, but the user does not want it on the
template yet (2026-12-22).

Notes from the user, for later:

- There will be more kinds of TypeScript project than these, as the libraries
  have several types already.
- The lab, the trading app and `trading-data` are monorepos, while each library
  is a repository of its own. The design should perhaps take this into account.

Found by the trading app's update to `base`, and not decided yet:

- **Inheritance.** The shared rule allows it only to implement an interface. The
  app also allows a base class that a framework provides, which Qt needs, and
  so do the user's global rules. The shared rule may be the one to widen.
- **Places.** The app keeps its backlog in `docs/plans/`, its designs in
  `docs/design/` and its architecture in `docs/design/modules.md`. The shared
  rules name `.scratch/` and `docs/architecture.md`. The lab has the same
  question.
- **Existing code.** The shared rules bring a touched unit's existing code in
  line. The app's rules check only new and changed code.
- **Checks that never run.** A project whose own `verify` does not run
  `tools/checks.json` misses the checks of the first layer that brings some.
  `add` and `sync` could warn about it. The app and the lab are such projects.
- **The marker's place.** It is at the root now, so a `verify` that chooses its
  checks by path, as in the app and the lab, may run every test after a sync
  that changed only the tools.

Found by the lab's move to the TypeScript layers, and not decided yet:

- **One copy of a shared package.** A linked library loaded its own copy of
  `@js-temporal/polyfill`, and a unit test failed. The lab sets
  `resolve.dedupe` in its own `vitest.config.ts`. The list depends on what a
  project shares with its libraries, so `vitest.unit.config.ts` cannot simply
  hold it. The React layer needs the same for React, so its design is the place
  to decide it.

- **`react/exhaustive-effect-dependencies`.** It rejects a dependency that the
  effect does not read, while the lab's effects often list one only as the
  trigger to run again, such as a retry counter. The lab has 11 inline
  exceptions, each with its reason. A question for the React layer's design.
- **Imports in stories.** The base lint file turns `no-restricted-imports` off
  for `**/test/**` only. The lab also turns it off for `**/stories/**` and each
  app's `playwright.config.ts`, since a story may show a part that its package
  does not export. A question for the React layer's design too.
- **Import cycles in an app.** Most came from the entry point and the React
  contexts sharing a folder: the entry point imports the router, which imports
  the pages, which read the contexts. The lab keeps the contexts in `src/app/`,
  apart from `src/setup/`. The React layer's design may state such a rule.
- **Exceptions that stay the lab's own.** Files that draw on a canvas may set
  properties of a parameter named `context` (`no-param-reassign`), and five
  functions turn off `typescript/no-unsafe-type-assertion`, each with a reason.

## 8. Move the design's lasting reasons into permanent docs

`.scratch/design/project-template.md` holds the design of the layers and the
commands, and `.scratch/design/rust-workspace.md` that of the Rust workspace,
all of it built. Its reasons that the README and the conventions do
not state move to `docs/`, and the record goes. Item 2 then points to the new
place. It waited for `trading-data`, the template's first real project, to show
what changes in the design. The switch to `trading-data` finished by 2026-12-23, so
nothing blocks it.

## 9. One template system for projects and libraries

The `mrzli-jslib` libraries get their files from a second template system in
`~/projects/personal/mrzli-jslib/.meta`, with its own layers, `create`, `sync`
and `update-deps`. The proposal: the library layers move here, as
layers on top of `base` and `languages/typescript`, and `.meta` keeps only what
spans the libraries, such as linking, dependency checks, renames, bringing
branches together and packing.

- **Done on 2026-12-21, the first step:** `.meta` and the libraries take the
  general and TypeScript rules from here, and `.meta` keeps only its library
  rules. `.meta` is a project of the template with the `base`, `tooling` and
  `languages/typescript` layers. The rest, moving the library layers, is not
  decided yet. The work in `.meta` and the libraries goes to the live session
  in their parent folder, `~/projects/personal/mrzli-jslib`.
- **Agreed on 2026-12-21:** the shared TypeScript rules name no test runner.
  The `tooling` layer's own rules say Bun's, and the library rules Vitest.
  This is the step for now. `workspaces/typescript` names Vitest in its own
  rules. `languages/typescript` has only the unit test configuration, so the
  library rules keep naming it until the library layers move.
- **Order, agreed on 2026-12-21:** the trading lab (item 4), whose work gives
  `languages/typescript` what a whole TypeScript project needs; then the move
  of the library layers, if it still pays.
- To settle: files that are starting files here and owned in a library, such
  as `AGENTS.md`; libraries have no `bin/dev`; the rule on which type of
  library may use which; whether creating a library stays a `.meta` command.
- `.scratch/investigations/library-layers-fit.md` says how well they fit: the
  files well, the commands badly. It lists the decisions still open, and
  recommends waiting with the rest until a TypeScript layer has a root
  `package.json`, which `workspaces/typescript` has.

## 12. A layer for apps that run in a browser

The layer `apps/browser` is built, slice 1 of `.scratch/design/browser-layer.md`.
The user's browser game, `~/projects/personal/mrzli/nereus`, started from it and
reports what does not fit; item 14 is its first report. The lab may take the layer
after that, if the user wants. The design splits the React layer of item 4 in two:
the browser's parts, built, and React's on top when that layer is due.

## 13. One unit for listing a project's files through Git

`tools/src/typescript/type-check.ts` in `workspaces/typescript`,
`tools/src/browser/config-folders.ts` in `apps/browser` and
`src/bootstrap/workspace.ts` in `tooling` each list files with `git ls-files`,
without the deleted ones and duplicates. Found by the review of the browser layer.
One function in `src/bootstrap/` could serve all three. It changes files that every
project gets at its next sync, so it was left out of that layer's work.

## 14. Let a project's own commands run stoppable programs

Proposed by `nereus` in a handoff on 2026-12-22, and not decided yet. Both changes
are to files that every project with the layer gets at its next sync.

- **Make `runStoppable` usable outside its folder.** It runs a program until it is
  stopped, and passes SIGINT, SIGTERM and SIGHUP on to it, also a signal that comes
  while the program starts. It is in `tools/src/browser/run-stoppable.ts` of
  `apps/browser`. That folder has no `index.ts`, and the lint rules reject a deep
  import, so a project's own command that runs a server cannot use it. `nereus`
  wrote its own copy for `bin/dev play`. `passingOnStops` in `logged-runs` does not
  fit, since it ignores SIGINT on purpose.
  - The handoff recommends moving it, with its tests, to `src/bootstrap/` in
    `tooling`, beside `runInherited`: nothing in it concerns browsers, and projects
    without the browser layer get it too. The other option is an `index.ts` in
    `tools/src/browser/`.
  - After a sync, `nereus` can delete its copy and the copy's tests.
- **Pass stop signals on when `bin/dev` restarts itself.** `restartWith` in
  `tools/src/dev.ts` of `tooling` only ignores SIGINT. A SIGTERM or SIGHUP sent to
  the outer `bin/dev` alone would end it and leave the new process running, with any
  server that it started. A reviewer found this by reading the code, and nobody has
  reproduced it. It can happen only in the run that first installs the packages of
  `tools/`. `runStoppable` may fit, if it can also carry the parent channel that
  `restartWith` passes to `runInherited`.

`src/dev.ts` and `src/bootstrap/` may import no package and none of the project's
code, as `tools/AGENTS.md` says.

## 16. Two wording points in the tools' `AGENTS.md`

Found by the reviews of the syncs of `trading-data` and `trading-app` on 2026-12-23,
in `layers/tooling/tools/AGENTS.md`. Every project gets that file, so make both with
the next change to the `tooling` layer.

- The rule on `--timeout` says that the project's `src/verify.ts` passes it. In
  `trading-app` that is `src/test.ts`. Name no file, such as "The project's own tests
  step passes the same `--timeout`".
- Some paragraphs are not rewrapped, such as the rule "The tools test with Bun's
  runner", which has a line much longer than its neighbors.

## 17. `serve` beside a server of the same checkout

Found by `nereus` on 2026-12-23, and not decided yet. Vite 8.4 refuses a second
development server for the same folder, with "Found another Vite dev process for this
project". `serve` of `apps/browser` first says that it uses another port when the
wanted one is taken by that server, and then Vite stops, so the messages contradict
each other. The rule in `browser-app.md` that agents serve beside the user holds only
between checkouts.

- **Pass Vite's `--bypass-lock`**, which its help and error message name. The two
  servers then share Vite's cache of prepared packages in `cacheDir`, so first check
  what happens when both write it. The release notes of Vite 8.4 give no reason
  connected with the cache.
- **Keep the lock**, and correct the message and the rule. Vite's error then gives the
  address of the server that runs already.
