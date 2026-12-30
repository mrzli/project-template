# Backlog

## 2. A `languages/python` layer

Python's conventions, configuration, checks for `tools/checks.json`, and
skeleton, built when the trading lab joins the template. The design is in
`.scratch/design/project-template.md`.

To decide with it: how a Python package in `libs/` is named. The TypeScript and Rust
rules take the whole path below `libs/`. The lab's 18 Python packages in `libs/be/` leave
`be` out of both the distribution's name and the module's, such as
`trading-lab-data-rates` and `trading_lab.data.rates`, while its frontend packages have
`fe`. The user left them as they are on 2026-12-26, until this layer.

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
lint rule on. The React layer, `apps/browser-react`, is built since 2026-12-30, by
`.scratch/design/react-layer.md`. Neither `nereus` nor the lab has taken it yet.
`flashcards-fe` uses React too, but the user does not want it on the template yet
(2026-12-22).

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
  `tools/checks.json` misses the layers' checks, among them the `tooling`
  layer's lint of `tools/`. `add` and `sync` could warn about it. No project is
  in that state now. The app was the last, until 2026-12-25.
- **The marker's place.** It is at the root now, so a `verify` that chooses its
  checks by path, as in the app and the lab, may run every test after a sync
  that changed only the tools.

Found by the lab's move to the TypeScript layers, and not decided yet:

- **One copy of a shared package.** A linked library loaded its own copy of
  `@js-temporal/polyfill`, and a unit test failed. The lab sets
  `resolve.dedupe` in its own `vitest.config.ts`. The list depends on what a
  project shares with its libraries, so `vitest.unit.config.ts` cannot simply
  hold it. The React layer settles it for apps, whose `vite.config.ts` the project
  owns, but not for unit tests.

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
  decided yet.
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
Since 2026-12-29, its starting page is in a layer of its own, `apps/browser-plain`.
The user's browser game, `~/projects/personal/mrzli/nereus`, started from it and
reports what does not fit; item 14 is its first report. The lab may take the layer
after that, if the user wants. React's parts are in the layer `apps/browser-react`, on
top of it.

## 13. One unit for listing a project's files through Git

`tools/src/typescript/type-check.ts` in `workspaces/typescript`,
`tools/src/browser/config-folders.ts` in `apps/browser`, and
`src/bootstrap/workspace.ts` and `src/imports/check-imports.ts` in `tooling`
each list files with `git ls-files`, without the deleted ones and duplicates. So does
`appManifests` in `tools/src/run-add.ts`, in this repository's own program.
Found by the review of the browser layer. One function in `src/bootstrap/` could
serve all four. It changes files that every project gets at its next sync, so it
was left out of that layer's work.

## 14. Let a project's own commands run stoppable programs

Proposed by `nereus` in a handoff on 2026-12-22, and not decided yet. Both changes
are to files that every project with the layer gets at its next sync.

- **Make `runStoppable` usable outside its folder.** It runs a program until it is
  stopped, and passes SIGINT, SIGTERM and SIGHUP on to it, also a signal that comes
  while the program starts. It is in `tools/src/browser/run-stoppable.ts` of
  `apps/browser`. That folder has no `index.ts`, and the imports check rejects a deep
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

## 17. Show the strict lint of `tools/` in the editor

Proposed by `mrzli-jslib/.meta` on 2026-12-25. The user decided to leave it out for
now.

In a project without a root `.oxlintrc.json` that sets `options`, the Oxc extension
for VS Code shows neither the type-aware problems in `tools/` nor its unused disable
comments. These are `trading-app`, `trading-data`, `.meta` and this repository.
`bin/dev verify` reports both.

- The settings `oxc.typeAware` and `oxc.unusedDisableDirectives` in
  `.vscode/settings.json` turn them on. A layer could own the settings in a merged
  file.
- They are not enough. `oxlint-tsgolint` is installed only in `tools/`, where the
  extension (1.64.2) does not look for it, as read in its code. `oxlint --lsp`, run
  from the project's root as the extension runs it, then reported "Failed to find
  type-aware linter executable", which the extension shows as an error.
- `oxc.path.tsgolint` set to `tools/node_modules/.bin/tsgolint` should fix that. The
  same path in `OXLINT_TSGOLINT_PATH`, which the extension sets from it, worked with
  `oxlint --lsp`. Nobody tried it in VS Code. The extension documents no relative
  paths and does not support `${workspaceFolder}`, so an update could bring the
  error back.

Take it up again when Oxc documents a way to name a program in a subfolder.

## 18. Outdated comments on the layers' checks

Make these changes with the next one to the `tooling` layer, since every project gets
the files.

- Found by `mrzli-jslib/.meta` on 2026-12-25. The comment at the top of
  `layers/tooling/tools/src/checks.ts` ends with "Pure: verify reads the file". A
  project's `lint` command may read it too, as in `.meta` and `trading-app`. Name no
  command, such as "Pure: the caller reads the file".
- Found by `trading-data` on 2026-12-29. The same comment says that the `tooling`
  entry holds only the lint of `tools/`. It holds the check of imports too.
- Found by `trading-data` on 2026-12-29. The comment on `verifySteps` in
  `layers/tooling/tools/src/verify.ts` names only the lint as well. The project owns
  that file after its start, so this repository's own `tools/src/verify.ts` needs the
  same change by hand.

## 19. The check of imports does not see `require`

Found by the review of `trading-data`'s sync on 2026-12-29, and not decided yet.
`findImports` in `layers/tooling/tools/src/imports/find-imports.ts` finds neither
`import x = require('../b/c')` nor `require('../b/c')`, so such a path into a unit
passes. Either the check handles both, or the TypeScript code style lists the gap
among its review checks.

## 20. Checks that wait for each other

Optional, of low priority. Proposed by `nereus` on 2026-12-29, and the user agreed to
record it only. Look at it only if unit tests still fail under load with the limit of
30 seconds in `vitest.unit.config.ts`, which the user chose "for now".

When several agents each run a full check at once, the checks compete for the
processor. They could wait in line instead, so that only one runs at a time on the
computer. It would belong to the `tooling` layer, where `bin/dev` comes from. The user
suspects that it is complicated and might even be slower. Giving each check fewer cores
is simpler, but makes a single check slower, which is the usual case.

Measured in five clones of `nereus` with five checks at once, before the higher limit: 4
to 7 failed tests for each check, most of them past their time limit.

## 21. The Node.js version in the README's requirements

Found by the session of `nereus` on 2026-12-30, and not decided yet. The README
asks for Node.js 22.18 or newer with `apps/browser`. The TypeScript rules tell
code that only Node runs to use the global `Temporal`. Node 22.24.0, 24.24.0 and
25.9.0 do not have it by default, and 26.0.0 does, found by running each.
Recommended: ask for Node.js 26 or newer, as the README of `nereus` does.

## 22. Local dates and times in the rule of UTC

Found on 2026-12-30, and not decided yet. The user's global instructions now say
more than the rule in `layers/base/docs/conventions/shared/base/code-style.md`:
a value that is not a moment, such as a birthday or an alarm at 7:00 every day,
stays a local date or time, and code may convert to local time to find which
local day a moment falls on. The template's rule allows local time only in text
that a person reads. Recommended: bring the template's rule in line.
