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
Both projects still have the template's version from before it had layers.

`.scratch/investigations/trading-lab-fit.md` says what the lab needs and which
layers its files justify. Of the decisions it lists, the first four, which
layers, where tests go, how strict the lint is and the line width, are settled
below.

Agreed on 2026-12-21:

- The lab takes the small update first: the current tools and `base`.
- `languages/typescript` holds what every TypeScript project needs, with
  Vitest. A `react` layer on top holds what pages need. There is no back-end
  layer, since it would be empty today.
- The lab's TypeScript tests and stories move into test folders, as the shared
  rule says, when the lab takes `languages/typescript`.
- The lab takes the libraries' strict lint rules, a few at a time, with two
  changes for every project, which are in the shared rules: a one-letter name
  is allowed where it is clear, and full JSDoc is required only in a package
  that other repositories use. `languages/typescript` will leave out Oxlint's
  `jsdoc/require-param`, `require-property`, `require-returns` and
  `require-yields`, as `tooling` does, and the libraries keep them.
- Lines are at most 100 characters in every project. The lab's files are
  reformatted once, when it takes `languages/typescript` and no other branch is
  open there.

`.scratch/design/typescript-layer.md` has the design: `languages/typescript`
for what all TypeScript code shares, and a new `workspaces/typescript` for a
monorepo, both agreed. It lists the slices, and the decision that is open.

Notes from the user, for later:

- There will be more kinds of TypeScript project than these, as the libraries
  have several types already.
- The lab, the trading app and `trading-data` are monorepos, while each library
  is a repository of its own. The design should perhaps take this into account.

What is known already:

The trading app and the trading lab add the `base` layer at their next sync
(`bin/dev add <path> base`). Until then their `tools/` point to the general
rules in `docs/conventions/shared/base/`, which they lack. After their next
sync, each also drops the lines of `tools/.gitignore` and `.gitignore` that
the template's block now holds, outside the block. Each also copies
into its own `AGENTS.md` the rule in `layers/base/AGENTS.md` that says to
read the conventions, since `add` and `sync` leave that file as it is.

Found by the trading app's update to `base`, on its branch
`tooling/template-base-layer`, and not decided yet:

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

Two nits from the libraries' review, to fix with the next change to the layers,
both in the TypeScript layer's shared `documentation.md`:

- Its last paragraph names only `jsdoc/require-param` and
  `jsdoc/require-returns` as the rules that a package used by other
  repositories turns on. The libraries also keep `jsdoc/require-property` and
  `jsdoc/require-yields`.
- Lines 17 and 64 are longer than 80 columns.

## 8. Move the design's lasting reasons into permanent docs

`.scratch/design/project-template.md` holds the design of the layers and the
commands, and `.scratch/design/rust-workspace.md` that of the Rust workspace,
all of it built. Its reasons that the README and the conventions do
not state move to `docs/`, and the record goes. Item 2 then points to the new
place. It waits until `trading-data`, the template's first real project,
has shown what changes in the design.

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
  This is the step for now. Once `languages/typescript` brings Vitest with its
  settings and packages (item 4), the layer names it outside the shared rules
  that `tooling` copies, and the library rules drop theirs.
- **Order, agreed on 2026-12-21:** the trading lab (item 4), whose work gives
  `languages/typescript` what a whole TypeScript project needs; then the move
  of the library layers, if it still pays.
- To settle: files that are starting files here and owned in a library, such
  as `AGENTS.md`; libraries have no `bin/dev`; the rule on which type of
  library may use which; whether creating a library stays a `.meta` command.
- `.scratch/investigations/library-layers-fit.md` says how well they fit: the
  files well, the commands badly. It lists the decisions still open, and
  recommends waiting with the rest until `languages/typescript` has a root
  `package.json`.
