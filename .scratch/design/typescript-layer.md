# The TypeScript layers

**Partly agreed.** On 2026-12-22 the user agreed to two layers (decision 1) and
to relying on the order of Oxlint's overrides, with a test (decision 2), and so
to the first slice. The user then agreed to slices 2 and 3, to decision 3 and to
slice 4. Slices 1 to 4 are done, and slice 5 is still a proposal. It builds
on the decisions in backlog item 4 and on
`.scratch/investigations/trading-lab-fit.md`. Facts are marked as
**ran**, **documented** or **assumed**. The trials ran in temporary copies on
2026-12-22, with Bun 1.5.0, TypeScript 7.0.2, Oxlint 1.97.0, Oxfmt 0.82.0 and
Vitest 5.1.2.

## In short

- **Two layers instead of one.** `languages/typescript` holds what all
  TypeScript code shares: the rules and three base files. A new layer,
  `workspaces/typescript`, holds what a monorepo needs: the root package, the
  versions, the checks and a starting package.
- **No list of packages to maintain.** The type check finds every
  `tsconfig.json` through Git, and fails for a TypeScript file that its nearest
  one does not read.
- **Strict lint for everyone from one base file.** A project that adopts it in
  steps lists the rules it has not taken yet in its own file.
- **One version of each package in the whole template,** moved together by
  `update-deps`.

## Decisions for the user

Ordered by what blocks the most.

1. **One TypeScript layer or two.**
   - (a) Two: `languages/typescript` for the language, `workspaces/typescript`
     for a monorepo.
   - (b) One layer with both.

   Agreed: (a). `.meta` already has `languages/typescript`, to pass the
   rules on to the libraries. With (b), its next sync would give it a root
   `package.json` and checks that it has no use for. A library in its own
   repository could not take the layer either. With (a), a kind of project
   that comes later is one more layer, such as `libraries/typescript`.
2. **Relying on the order of Oxlint's overrides.** A project that has not taken
   a rule yet must turn it off, also where the base file sets it for `src/`
   only. That works in an `overrides` entry of the project's file (ran). Oxlint
   documents that `extends` merges overrides and that later configurations win,
   but not outright that the project's own overrides come after the extended
   ones. Its documentation, read again on 2026-12-22, does not state it.
   - (a) Rely on it, with a test in the template that fails if it changes.
   - (b) Do not extend. Each project keeps the whole list of rules, which a
     sync cannot keep current.

   Agreed: (a). A change would show at once, as lint errors.
3. **The lab's `@/` imports.** The shared rule asks for relative imports. The
   lab has 449 imports through `@/`, in 213 files.
   - (a) The lab changes them to relative imports, by script.
   - (b) The shared rule allows an alias inside an app.

   Agreed: (a), as part of the lab's move to the layer. The alias breaks when
   the source gets a `tsconfig.json` of its own, and keeping it would need an
   exception to the shared rule and settings in each app.

## `languages/typescript`

Requires `base`, as now. It owns:

| File | Holds |
| --- | --- |
| `docs/conventions/shared/typescript/` | the rules, as now |
| `tsconfig.base.json` | the libraries' compiler options, with `noEmit`, no DOM and `types: []` |
| `.oxlintrc.base.json` | the libraries' lint rules, without `id-length` and the four `jsdoc/require-…` rules, and with `**/src/**` and `**/test/**` in place of `src/**` and `test/**` |
| `vitest.unit.config.ts` | a Vitest project named `unit`: `**/test/unit/**/*.test.ts`, in Node, with the `@mrzli-jslib/source` condition. It leaves out `.links/`, since Vitest follows the links to the libraries, and other checkouts and temporary files of the project |

The same three files worked unchanged in a monorepo and in a lone library with
`src/` and `test/unit/` at its root (ran). A library layer can add
`declaration`, the four JSDoc rules and its build in files of its own.

## `workspaces/typescript`

Requires `base`, `tooling` and `languages/typescript`.

### A package's folder

```text
libs/greeting/
  package.json
  src/tsconfig.json          extends the base
  src/index.ts
  src/greeting.ts
  test/unit/tsconfig.json    extends the base
  test/unit/greeting.test.ts
```

- **A `tsconfig.json` in each code folder,** so that the source cannot see the
  tests' types. Editors and Oxlint find the nearest one by themselves (Oxlint's
  help documents it). A folder that runs in Node or Bun names those types in
  its own file. React's browser code extends React's base file instead.
- **Rejected:** `tsconfig.src.json` and `tsconfig.test.json` beside
  `package.json`, as in the libraries. They need a third file that refers to
  them.
- **The kinds of test** are folders under `test/`, as the testing rules say:
  `unit` here, `component` with React.

### What it starts

`libs/greeting`, a small package with one function and its test. Rust starts a
program in `apps/cli`, because every Rust program runs the same way. A
TypeScript app runs in a browser, in Node or in Bun, and this layer cannot know
which. The React layer starts a page. The project adds any other app.

The project owns the list of workspace folders, which starts as `apps/*`,
`libs/*` and `libs/*/*`. The lab keeps `apps/*/fe` and `libs/fe/**`.

### The files

| File | How | Notes |
| --- | --- | --- |
| `package.json` | started and merged | The layer owns `private`, `type`, its entries in the top-level `catalog`, and its `devDependencies`. The project owns `name` and `workspaces`. |
| `.oxlintrc.json` | started | extends the base file, turns on type-aware rules, which only a root file may do (documented), and holds the project's exceptions |
| `.oxfmtrc.json` | started and merged | The layer owns `printWidth` (100), `singleQuote` and `sortImports`. Oxfmt has no `extends`. The project owns `ignorePatterns`. |
| `vitest.config.ts` | started | `projects: ['./vitest.*.config.ts']`, so a React layer's test project joins by being there. Vitest documents globs and this form of file name. |
| `tsconfig.json` | started | covers the root's own `*.config.ts` files |
| `bunfig.toml` | merged block | exact versions, three days' minimum age, the isolated linker. The project adds tables such as `[install.cache]` outside the block. |
| `.gitignore` | merged block | `node_modules/` and `.links/` |
| `tools/src/typescript/`, `tools/test/typescript/` | owned | the program of the checks below, `main.ts`, with the commands `install [--frozen-lockfile]`, `type-check` and `package-names` |
| `docs/conventions/shared/typescript-workspace/` | owned | the rules of the workspace: a package's folder, dependencies, Vitest as the runner, lint exceptions |
| `tools/checks.json` | merged | the checks |

The started `ignorePatterns` leave out `tools/`, which has its own check,
Markdown, TOML, the lockfile, and three files that a sync writes in its own
layout: `.oxfmtrc.json`, `.project-template.json` and the root `package.json`.
Without the first two, the format check failed on a new project with six layers
(ran). Oxfmt sorts `package.json`'s keys and dependencies, and a sync adds a
later layer's dependencies at the end, which would fail the check (ran for the
sorting).

### The checks

| Step | Runs |
| --- | --- |
| packages | links the `@mrzli-jslib` libraries of the root and each package, then `bun install --frozen-lockfile` |
| package names | a script, which fails for a package in `libs/` whose name, without its scope, is not its path below `libs/` joined with hyphens |
| format check | `oxfmt --check` |
| lint | `oxlint --deny-warnings --disable-nested-config` |
| type check | a script, see below |
| unit tests | `vitest run --project unit --passWithNoTests`, since a project that adds the layer may have no unit test |

- **`--disable-nested-config` stays.** With it, only the root file sets the
  rules, so exceptions for one package go there, as an override with its path.
  Leaving `tools/` out needs it beside the ignore pattern: with the pattern
  alone, Oxlint still lints `tools/` with the nested file there (ran).
  The flag also keeps a nested file with `options`, which Oxlint refuses outside
  the root file, from failing the run, even in an ignored folder (ran). The
  owned `tools/.oxlintrc.json` has none, so an editor, which does not pass the
  flag, can read it. Its settings are flags of the `tooling` layer's lint step
  in `tools/checks.json`, so that a sync brings both together.
- **Order.** `packages` has the optional field `"prepares": true`: it runs first
  and alone. All other steps are independent, so a project may run them side by
  side. The template's own `verify` runs them in order. `readChecks` gives the
  steps that prepare first, whichever entry they are in.
- **After a change to a `package.json`,** the frozen install fails and names the
  command `bun tools/src/typescript/main.ts install`, which links the libraries
  and updates `bun.lock`. `bun install` alone fails for a library that is not
  linked yet.
- **The lab** runs these steps as parts of its own `verify`, and drops its own
  Oxlint, Oxfmt, type check and Node test parts. Its browser tests, Storybook,
  page tests and Python checks stay.

### The type check

A script runs `tsc --noEmit --listFiles -p` for each `tsconfig.json` that Git
lists outside `tools/`, several at a time. It fails when one fails, or when Git
lists a TypeScript file that its nearest `tsconfig.json` did not read, the one
in its own folder or in the closest folder above it.

On a copy of the lab (ran):

| | Configurations | Seconds |
| --- | --- | --- |
| one at a time | 25 | 13.1 |
| side by side | 25 | 6.8 |
| side by side, with a second configuration per package | 49 | 11.5 |

It also found two files that nothing checks today: `vitest.config.ts` and
`vitest.setup.ts`.

The built script runs half as many side by side as there are processors. With 53
small configurations on 24 processors (ran), in seconds:

| Side by side | 1 | 2 | 3 | 4 | 6 | 12 | 24 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Seconds | 1.81 | 1.03 | 0.78 | 0.66 | 0.53 | 0.44 | 0.42 |

It shows an error once, although each configuration that reads the file reports
it, and then the configurations that failed.

**Rejected:**

- **`tsc --build` with project references.** A referenced project must be
  `composite` (documented). Then each `tsconfig.json` must also refer to every
  package that it imports, which repeats `package.json` by hand. Without those
  references the build fails (ran). Referring to projects that are not
  `composite` works in the libraries, but goes against the documentation.
- **One configuration for the whole repository.** Every file would see the
  same types, so a library could use the DOM or Node unnoticed.

## Where the tools are installed

`oxlint`, `oxlint-tsgolint`, `oxfmt`, `typescript` and `vitest` are installed
at the project's root, and `tools/` keeps its own copies. Using only those in
`tools/` fails: Oxlint, started from the root, does not find its type-aware
program there (ran). Editors also look at the root (assumed).

**One source for versions.** Several layers name the same package. The
template's check refuses two versions of one package across the layers, and
`update-deps` resolves all of them together. A shared file of versions was
rejected: each layer's `package.json` must be complete by itself. A library
cannot use the catalog, since Bun allows one only with `workspaces` (ran).

## Lint in steps

- `.oxlintrc.json` ends with one override for `**` that turns off the rules the
  project has not taken yet. Taking a rule means removing its line. An
  exception for one package is an override with its path.
- Turning a rule off under the top-level `rules` is not enough for a rule that
  the base sets for `src/` only (ran).
- A new project starts with no exceptions.

## The template's commands

| Command | Change |
| --- | --- |
| `add` | Leaves out `libs/greeting` in a project with its own root `package.json`, as it does Rust's starting program for a `Cargo.toml`. |
| `create`, `add` | With a workspace: link the libraries, then `bun install` at the root before `verify`, which writes `bun.lock`. No layer ships this lockfile, since its content depends on the project's layers. |
| `sync` | When the root `package.json` changes: link, install, and commit `bun.lock` too. Today a sync passes and commits `package.json` without the lockfile (ran). |
| `update-deps` | Reads the versions of every layer's `package.json`, also in `catalog`, resolves them once, and writes each place. |
| `layers`, `verify` | Refuse two versions of one package across layers. |
| `verify-layers` | Covers `workspaces/` too, together with Rust in one project (ran). |

`installWorkspace` in `tools/src/bootstrap/` links the libraries of a workspace
and installs it, for these commands and the `packages` step.

## `tools/` and the shared files

`tools/` stays a package of its own, since a Rust project has it too. It copies
the TypeScript rules, `tsconfig.base.json` and `.oxlintrc.base.json`
(`LAYER_COPIES`), and its own two files extend the copies and add only what
differs, such as Bun's types. So the lint rules exist once. Built in slice 1:

- **The import path rule holds in `tools/` too.** It is the check of imports of
  the `tooling` layer, not `no-restricted-imports`, whose pattern sees only the
  import's text, so it cannot tell a unit from a group.
- **The `vitest` rules stay on in `tools/`.** They check only tests that import
  from `vitest`, so they report nothing for Bun's runner (ran).

## React fits without a format change

A stand-in React layer added its versions to the `catalog`, its field to
`.oxfmtrc.json`, a browser `tsconfig` file, a lint file and a Vitest project.
`layers` accepted it and `create` passed (ran). One step was by
hand: adding React's lint file to `extends` in `.oxlintrc.json`. A layer can add an
item to a list of a JSON file since then, as `react-layer.md` beside this file says.

## The order

1. **First slice, built:** the base files in `languages/typescript`, and
   `tools/` extending its copies of them. Useful alone: one source for the lint
   rules and compiler options of every project's tools, which `.meta` can also
   pass on to the libraries.
2. **Built:** the commands: installs, the lockfile, `update-deps` and the version
   check. `update-deps` also runs the check of every layer before it writes when
   a version outside the `tooling` layer moves, since this repository's own
   `verify` does not run those layers' checks.
3. **Built:** `workspaces/typescript`, with its scripts and checks. From here,
   `create` makes a TypeScript monorepo.
4. **Done:** the lab takes it, as below.
5. **Waiting:** the React layer, from its own design. Backlog item 4 says when.

## What the lab does

Agreed on 2026-12-22, in this order. Its checks pass after each step, and the
user approves each merge in the lab's own session. All four steps are merged.

1. Changes its `@/` imports to relative ones, by script, and drops the alias.
   This comes first, since the layer's `tsconfig.base.json` replaces the lab's
   file of that name, which defines the alias.
2. Moves tests and stories into test folders, and gives each its
   `tsconfig.json`.
3. Takes the layer. It moves its catalog to the top level, removes its own
   `[install]` table from `bunfig.toml`, since the layer's block has one and
   TOML allows a table once, and adds the run of `tools/checks.json` to its
   `verify`. It reformats to 100 columns in the same step, while no other branch
   is open, and turns off the lint rules that fail, in its own file.
4. Turns those lint rules on, a few at a time.

Until the React layer exists, it keeps its own browser `tsconfig` file, its
React `paths` and its browser and story test projects. For its Temporal setup,
its `vitest.config.ts` lists the unit project itself, with
`extends: './vitest.unit.config.ts'`, the name `unit` and its `setupFiles`. The
name must be repeated, since Vitest never inherits it (documented, ran).

## Choices made here

- The layer's name, `workspaces/typescript`.
- A library as the starting package, not an app.
- A `tsconfig.json` per code folder.
- A file counts as covered only when its nearest `tsconfig.json` reads it, so
  that the source cannot see the tests' types. The alternative, that any
  configuration reads it, let a source file without a `tsconfig.json` of its own
  use those types unnoticed, when a test imported it (ran).
- `"prepares"` as a new field in `tools/checks.json`.
- The TypeScript scripts live in `tools/src/typescript/`, owned by the layer.
- No lockfile in the layer.

## Not verified

- The time of the lab's type check after the real split: the 49 configurations
  repeat the same files, and the 7 for apps failed because of the `@/` alias.
- Bun's documentation does not say that a folder which a `workspaces` pattern
  matches may lack a `package.json`, as Rust's `apps/cli` does under `apps/*`. It
  refers to npm's format, which counts only folders with one. It works (ran), and
  `verify-layers` fails when that changes.
- The lint findings in the lab under the final base file.
