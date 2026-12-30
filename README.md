# Project Template

A template for projects, in layers that a project takes and keeps up to date.
`bin/dev layers` lists them. Each layer's purpose line is the `description` in
its `sync.json`:

| Layer | Requires | Purpose |
| --- | --- | --- |
| `base` | none | What every project has: its README, AGENTS.md, architecture notes, glossary, backlog, general conventions, and ignored temporary folders and `.env` files. |
| `tooling` | `base` | bin/dev, one command for the project's tasks, and tools/, the Bun package behind it. |
| `languages/typescript` | `base` | TypeScript: the shared rules for writing, documenting and testing TypeScript code, and its base compiler options, lint rules and unit test configuration. |
| `workspaces/typescript` | `base`, `tooling`, `languages/typescript` | A TypeScript monorepo: a Bun workspace with a starting package, one version of each dependency, and its format, lint, type and test checks. |
| `apps/browser` | `base`, `tooling`, `languages/typescript`, `workspaces/typescript` | Apps that run in a browser: Vite, compiler options for the browser and for Node, and a check that opens each app's page in a headless browser and fails on errors. It starts no page: a project takes a layer such as apps/browser-plain or apps/browser-react for one. |
| `apps/browser-plain` | `base`, `tooling`, `languages/typescript`, `workspaces/typescript`, `apps/browser` | Starts a page without a framework in apps/web/, with its page test, for a project with apps/browser. |
| `apps/browser-react` | `base`, `tooling`, `languages/typescript`, `workspaces/typescript`, `apps/browser` | Apps with React: React Router, Tailwind and the controls library, compiler options and lint rules for React, and the rules they share. Starts a page in apps/web/, with its page tests, for a project with apps/browser. |
| `languages/rust` | `base`, `tooling` | Rust: a Cargo workspace with a starting program, a pinned toolchain, its format, lints and checks, and the shared rules for writing, documenting and testing Rust code. |

What each layer gives a project:

- `base`: starts `README.md`, `AGENTS.md`, `docs/architecture.md`,
  `docs/glossary.md` and `.scratch/backlog.md`, owns
  `docs/conventions/shared/base/`, and merges into `.gitignore` the temporary
  folders and the `.env` files at the root, such as `.env` and `.env.local`.
  Only their templates, named `.env*.template`, such as `.env.template`, stay
  committable; other names, such as `.env.example`, are ignored too.
- `tooling`: `bin/dev` and `tools/`. The commands are declared once with
  `@mrzli-jslib/cli`, which reads them, writes their help, and completes them
  in the shell through Archon. Since `tools/` is TypeScript, it owns copies
  of what its code uses from `languages/typescript`: the rules in
  `tools/docs/conventions/shared/typescript/`, and two base files, which
  `tools/tsconfig.json` and `tools/.oxlintrc.json` extend. It also makes
  `tools/checks.json`, the layers' checks, which `bin/dev verify` runs (see
  "Checks"), and merges into it its lint of `tools/` and its check of
  imports, the program in `tools/src/imports/`.
- `languages/typescript`: owns the TypeScript rules in
  `docs/conventions/shared/typescript/`, and three files that a project's
  own configuration builds on (see "The TypeScript base files").
- `workspaces/typescript`: a monorepo of TypeScript packages, with apps in
  `apps/` and the packages they share in `libs/`. It starts the root files
  `package.json`, `tsconfig.json`, `.oxlintrc.json`, `.oxfmtrc.json` and
  `vitest.config.ts`, and one small package in `libs/greeting/`. It keeps
  current, by merging:
  - in `package.json`, `private`, `type`, and its entries in `devDependencies`
    and in the `catalog`, which holds the versions that packages share;
  - in `.oxfmtrc.json`, the line width of 100, single quotes and sorted
    imports;
  - in `bunfig.toml`, exact versions, the three-day minimum age and the
    isolated linker, in an `[install]` table. TOML allows a table once, so a
    project adds other tables, such as `[install.cache]`, outside the block;
  - in `.gitignore`, `node_modules/` and `.links/`;
  - in `tools/checks.json`, its checks: the install of the packages, the check of
    the package names, the format check, lint, the type check and the unit
    tests.

  It owns the rules in `docs/conventions/shared/typescript-workspace/`, which
  say how a package is laid out, named and added, and the program behind three
  of the checks, in `tools/src/typescript/`. The check of the package names
  fails for a package in `libs/` whose name, without its scope, is not its path
  below `libs/` joined with hyphens, such as `game-rules` in `libs/game/rules/`.
  The type check runs the compiler for every `tsconfig.json` that Git lists
  outside `tools/`, and fails for a TypeScript file that its nearest one does
  not read, so there is no list of packages to maintain. The project owns the
  list of workspace folders and `bun.lock`.
- `apps/browser`: apps whose pages run in a browser, built and served with Vite. It
  has no framework and starts no page. It owns:
  - `libs/testing/page-test/`, the package `@project-template/testing-page-test`,
    with Playwright's configuration for an app's page tests, and a `test` that
    fails when a page reports an error, such as an uncaught error, a
    `console.error` or a missing file, and
    `collectProblems()`, which gives a program outside the page tests the same
    errors;
  - `tools/src/browser/`, the program that downloads the browser, runs the page
    tests of every folder with a `playwright.config.ts`, and serves an app
    while it is changed, each on a free port, or an app on the port given with
    `--port`;
  - `tsconfig.browser.base.json`, the compiler options of code that runs in a
    browser;
  - `tsconfig.node.base.json`, the compiler options of code that runs in Node, such
    as an app's configuration files;
  - `.playwright/cli.config.json`, which makes `playwright cli`, the
    command-line tool that agents look at a page with, use the same browser;
  - the rules in `docs/conventions/shared/browser-app/`.

  It merges the versions of its packages into the root `package.json`, its
  output folders into `.gitignore`, and two checks into `tools/checks.json`: the
  download of the browser, when it is missing, and the page tests. The download
  is Playwright's headless Chromium and FFmpeg, about 300 MB unpacked, in
  `~/.cache/ms-playwright/`, which all projects share. Each version of
  Playwright has its own.
- `apps/browser-plain`: starts one app without a framework, `apps/web/`, a page
  with a heading and a page test. It owns and merges nothing.
- `apps/browser-react`: apps with React. A project takes either it or
  `apps/browser-plain`. It starts one app, `apps/web/`, with React Router,
  Tailwind and the library `@mrzli-jslib/controls`: a start page, a page for an
  unknown address, and a page test of each. It owns:
  - `tsconfig.react.base.json`, the compiler options of React code, which lead an
    app and the linked libraries to one copy of the types of React and of
    `@js-temporal/polyfill`;
  - `.oxlintrc.react.base.json`, the lint rules for React: those of the hooks,
    `react/only-export-components`, and the `correctness` and `suspicious` rules of
    Oxlint's `react` plugin;
  - the rules in `docs/conventions/shared/browser-react/`.

  It merges into the root `package.json` the versions of what the app needs and the
  types that the root lists, and adds its lint rules to `extends` in the project's
  `.oxlintrc.json`, whose comments stay.
- `languages/rust`: owns the Rust rules in `docs/conventions/shared/rust/`,
  `rust-toolchain.toml`, which pins the toolchain with rustfmt and Clippy,
  and `rustfmt.toml`. Every Rust project is a Cargo workspace, with its
  programs in `apps/` and the crates they share in `libs/`. The layer starts
  the workspace's root `Cargo.toml`, with the newest edition and `rstest` for
  the crates to inherit, and one crate in `apps/cli/`, a small program that
  passes the checks and whose package has the project's name. It merges
  `/target/` into `.gitignore`, the `[workspace.lints]` tables into a block
  at the end of the root `Cargo.toml`, and its checks into
  `tools/checks.json`, which cover every crate of the workspace:
  `cargo fmt --all --check`,
  `cargo clippy --workspace --all-targets --config 'build.warnings="deny"'`
  and `cargo test --workspace`. The lint check also fails for a crate with no
  `[lints]` table, which would miss the workspace's lints, and for a lint in
  the settings that is unknown, renamed or removed.

  The layer has no check of which crate may use which. `trading-data` is to
  have one, which compares each crate's manifest with a table of allowed
  uses. When a second Rust project needs such a check, move the comparison
  from `trading-data` into this layer.

## The TypeScript base files

The `languages/typescript` layer owns three files that hold the settings of all
TypeScript code. A project's own files build on them and hold only what differs.

- `tsconfig.base.json`: the compiler options. It emits nothing and allows
  neither the DOM nor any package's global types, so a project's file adds
  those of the place where its code runs, such as `"types": ["bun"]`. Code that
  uses the global `Temporal` also sets `"lib": ["es2025", "esnext.temporal"]`,
  which replaces the base file's list.
- `.oxlintrc.base.json`: Oxlint's plugins and rules. The rules for source files
  and tests apply below any `src/` and `test/` folder, so they work in a
  monorepo and in a package with one `src/` at its root. It leaves
  `jsdoc/require-param`, `require-property`, `require-returns` and
  `require-yields` off, since only a package that other repositories use needs
  them. The extending file also sets `categories` and `ignorePatterns`, and a
  root one `options`, which the base file does not have. It has no rule on
  import paths, which the `tooling` layer's check of imports enforces (see
  "Checks").
- `vitest.unit.config.ts`: a Vitest project named `unit`, which runs the tests
  in every `test/unit/` folder in Node and reads linked `@mrzli-jslib`
  libraries from their source. Each test and each hook may take 30 seconds. It
  needs `vitest` where the file is, and does nothing until a `vitest.config.ts`
  lists it in `projects`.

To turn off a rule that the base file sets for some paths only, such as
`func-style` in `src/`, a project's file needs an entry in its `overrides`.
Turning the rule off in the top-level `rules` has no effect there. This relies
on behavior that Oxlint does not document: that a file's own overrides apply
after those of the files it extends. `tools/test/oxlint-overrides.test.ts`
runs Oxlint and fails when that changes.

## Checks

A layer lists its checks as data in `tools/checks.json`, a merged JSON file:
each layer with checks owns one entry, named by its path, that lists steps.
A step has a `name`, a `folder` relative to the project's root, and a
`command`, the program first. A step that the others need, such as an install
of packages, has `"prepares": true`: it runs before the others and alone. The
others do not depend on each other, so a project's own `verify` may run them
side by side.

```json
{
  "languages/rust": [
    { "name": "format check", "folder": ".", "command": ["cargo", "fmt", "--all", "--check"] }
  ]
}
```

A project's `bin/dev verify` runs the tooling's checks that its
`tools/src/verify.ts` holds, then the steps that prepare, then each entry's
other steps in the order of the layers' requirements, then the project's own
checks, one at a time. `sync` keeps the entries current. A check that must be
computed stays in the project's own `tools/src/verify.ts`. A project moved onto
the template by hand adds the run of `tools/checks.json` to its `verify`.

The `tooling` layer's entry holds two of its checks. The other tooling checks
are in `tools/src/verify.ts`, a starting file, which a sync never updates.

- The lint of `tools/`: `oxlint --deny-warnings --type-aware
  --report-unused-disable-directives-severity=error`. These settings are flags,
  since Oxlint refuses `options` in `tools/.oxlintrc.json` when an editor reads
  it as a nested configuration. The flags belong with that owned file, so a
  sync must bring both together.
- `imports`, `bun --no-env-file src/imports/main.ts`, which checks the paths of
  the relative imports of the TypeScript files below any `src/` of the whole
  project, `tools/` included, except those below `test/` or `stories/`. A folder
  with an `index.ts` or `index.tsx` is a unit, which code outside imports as a
  folder. A group, a folder with no code files of its own, lets imports through.
  Code outside a folder that has code files and no index imports nothing from
  it. The rule is in "Folders and imports" of the TypeScript code style.

## Fill marks

A starting file holds fill marks where the project's own text belongs. `create`
and `add` leave them, the `create-project` skill replaces them, and
`bin/dev unfilled <path>` lists those left. A mark is an HTML comment on one
line whose text starts with `fill:`, then what goes here. The starting files
that hold them:

- `base`: `README.md` (what the project does and for whom, what it needs to
  build and run, how to build, run and use it), `AGENTS.md` (what the project
  is, its top folders, its own rules, its checks), `docs/architecture.md`
  (its parts and how they depend on each other), `docs/glossary.md` (its first
  terms, or the mark is removed when there are none yet), and
  `.scratch/backlog.md` (its first items, or the mark is removed when it has
  none yet).

`add` gives `{{description}}` a mark of its own, `<!-- fill: the project's
description -->`, since it is given no description. In a TOML file, such as
`apps/cli/Cargo.toml`, that mark is the text of the `description` string.

## Requirements

- Git, and Bun 1.4 or newer, the first release with the global `Temporal`, which
  the tools use.
- Node.js, for a project with the `tooling` layer, whose format, lint, type and
  test programs start with `node`. With `apps/browser`, Playwright and Vite run
  in it too, and it must be version 22.18 or newer.
- A system that Playwright's Chromium runs on, for a project with the
  `apps/browser` layer, and network for its first `verify`.
- The `@mrzli-jslib` libraries, checked out at
  `~/projects/personal/mrzli-jslib`. A project with the `tooling` layer
  finds them two folders above itself, as `<root>/mrzli-jslib` for a
  project at `<root>/<owner>/<name>`, so `create` with `tooling` fails in
  its local stage when `<root>/mrzli-jslib` is missing.
- `rustup`, for a project with the `languages/rust` layer, whose checks
  run Cargo with the pinned toolchain, for `verify-layers`, and for
  `update-deps` when it checks every layer.
- `gh` (the GitHub CLI), logged in, for `--repo` and `repo create` only.
- `arc` (Archon's command), for `sync` and `update-deps` only.

## Repository layout

| Path | Contents |
| --- | --- |
| `layers/<layer>/` | A layer's files, at their paths in a project. A folder without a `sync.json` only groups layers. |
| `layers/<layer>/sync.json` | The layer's purpose and requirements, the files it owns and keeps owning, the starting files the project owns after setup, and the files it merges its parts into. |
| `bin/dev`, `tools/` | This repository's own tooling, itself a project of the `tooling` layer. |

Run `bin/dev verify` to check this repository and the layers, and
`bin/dev verify-layers` to also run the checks of the language, workspace
and app layers.

## How a project takes a layer

A layer's files come in three kinds:

- Owned files and folders: sync overwrites them, and removes a file of an
  owned folder that the layer lacks.
- Starting files: copied once, then the project's own; sync never touches
  them. Their placeholders `{{name}}`, `{{owner}}` and `{{description}}` are
  filled in when they are copied, in a `.toml` file escaped for the basic
  string (`"…"`) that each must stand in. Marks, HTML comments whose text
  starts with `fill:`, such as `fill: the project's purpose`, are left for the
  `create-project` skill to fill. Layers that start the same file are
  alternatives: a project takes only one of them, and `create` and `add`
  refuse both.
- Merged files: the layer owns parts of them, and sync keeps those current:
  - in a JSON file, such as `tools/package.json`, the fields and object
    entries the layer names, keeping the project's own. A layer can also add items
    to a list, such as a file to `extends` in `.oxlintrc.json`. That leaves the
    rest of the text as it is, so the file may hold comments. Sync does not take
    out an item that the layer no longer has;
  - in a text file, such as `.gitignore`, the block between a
    `# project-template begin` line and a `# project-template end` line, in
    the file's comment syntax. The begin line says that edits inside the
    block are overwritten. The project's lines outside it stay. A layer may
    also start such a file, such as `Cargo.toml`, which then gets the block
    at its end.

    The layer's `sync.json` names each text entry's `source`, the layer file
    that holds the lines, such as `{ "path": ".gitignore", "source":
    "gitignore.lines", "comment": "#" }`. The source sits under a name that
    nothing reads in place, since Git would take a file named `.gitignore`
    in a layer as ignore rules of this repository. The check refuses a layer
    file named `.gitignore`, anywhere in a layer.

  Several layers may merge into one file. Their parts come in `requires`
  order.

The marker file `.project-template.json`, at the project's root, records the
newest commit of this repository that changed `layers/`, and the project's
layers:

```json
{ "commit": "<commit>", "layers": ["base", "tooling"] }
```

A project from before the layers has the old marker
`tools/project-tooling.json`. Its next sync replaces it with
`.project-template.json`, listing only `tooling`. Until the project adds
`base`, sync notes that `tooling` requires it, and still syncs `tooling`.

## Commands

### `bin/dev create <path> --layers <layers> --description <text> [--repo private|public]`

Makes a new project from the layers, such as
`bin/dev create ~/projects/personal/<owner>/<name> --layers base,tooling
--description "One sentence."`.

- `<path>` must not exist. Its last two folders are the project's owner and
  name, as in `~/projects/personal/<owner>/<name>`: the owner folder must
  exist, and the name is lowercase letters, digits, dots, hyphens and
  underscores, starting with a letter or digit, at most 206 characters.
  With `languages/rust` among the layers, the name must also be one that
  Cargo accepts for a package: no dot, no digit at the start, no
  strict or reserved Rust keyword that Cargo refuses, such as `match`, and
  not `build`, `deps`, `examples`, `incremental` or `test`.
- `--layers` is comma-separated layer paths, such as
  `base,tooling,languages/rust`, and names every layer, also those that
  another requires: a list that lacks a required layer is refused, naming
  it. The marker lists exactly these layers.
- `--description` is one line of text, for `{{description}}` and the GitHub
  description. Quotes and backslashes are fine: `create` escapes them in a
  TOML file, such as `Cargo.toml`.
- `--repo private|public` also creates the GitHub repository, as `repo
  create` does. There is no `--push`: right after `create` the starting files
  hold their fill marks, so push once they are filled in, with
  `git push -u origin master`.

It works in three stages:

1. The checks, which write nothing: the path does not exist, its owner folder
   does, the name fits, the layers exist and their requirements are met, no
   two of them start the same file, the starting files plan without an unknown
   placeholder, this repository has no uncommitted or ignored files under
   `layers/`, and with `--repo`, `gh` is logged in and the owner has no GitHub
   repository of that name. When a check fails, it reports every problem it
   found and changes nothing.
2. The local project: the layers' owned, starting and merged files, with
   `{{name}}`, `{{owner}}` and `{{description}}` filled in and the fill marks
   left alone, `.project-template.json`, `git init` on the branch `master`,
   `bun install` at the root when a layer starts a `package.json` there, the
   new project's `bin/dev verify` when it has the `tooling` layer, which
   installs the tools' packages first, and the first commit. The install at the
   root links the `@mrzli-jslib` libraries first, and writes `bun.lock`, which
   no layer has, since its content depends on the project's layers.
   **When a step fails, it removes the unfinished folder**, so the same
   command can run again. The output of `verify` has been printed by then.
3. With `--repo`, the same code as `repo create`. **When it fails, it keeps
   the local project** and says to run `repo create` when the GitHub
   repository was not created, or how to set `origin` when only that failed.

### `bin/dev repo create <path> --visibility private|public --description <text>`

Creates the GitHub repository `<owner>/<name>` of the local project at
`<path>`, owner and name from its last two folders, with the GitHub CLI
(`gh`), and sets the project's `origin` to its SSH address. It clones and
pushes nothing, and ends with how to push. It checks first and changes
nothing when a check fails: the folder is a Git repository with no `origin`
yet and a folder name that fits `create`'s name rules, `gh` is logged in, and
the owner has no repository of that name. The
description is given again, since a project has no file to read it from.

### `bin/dev add <path> <layers>`

Adds layers to an existing Git repository, which may have layers already.
`<layers>` is the same comma-separated list as `create`'s, and lists only the
layers to add. It:

1. Refuses, and writes nothing: a path that is no existing Git repository
   folder or whose name does not fit `create`'s name rules, of which the
   rule that serves the package name `<name>-tooling` (no leading dot, at
   most 206 characters) applies only when `add` would write a `package.json`
   that takes the name, as those of the `tooling` layer's `tools/` and of
   `workspaces/typescript` do: without one, such as with
   `base,languages/typescript`, the name may also start with a dot followed by a
   letter or digit, as `.meta` does; a name
   that Cargo refuses, only when `add` would write a `Cargo.toml` that takes
   it, which is the one of the starting program in `apps/cli/`; an invalid
   marker; a layer the project has already (the marker lists the project's
   layers; a repository with no marker has none, and one with the old marker
   has `tooling`); a layer, the project's or given, that the template lacks; a
   layer whose requirements the project's layers and the list lack; two
   layers, the project's or given, that start the same file; a starting
   file that cannot be filled; this repository having uncommitted or ignored
   files under `layers/`; a root `package.json` without `workspaces`, or with a
   catalog inside `workspaces`, when a layer adds a top-level `catalog` to it; and uncommitted changes in the paths it writes.
2. Writes the owned files and the layers' parts of the merged files of all the
   project's layers, as a sync would, and the starting files of the added
   layers that the project lacks, with `{{name}}` and `{{owner}}` filled in
   and `{{description}}` filled with a fill mark for the description. It
   keeps the starting files the project has, such as its own `README.md`,
   and reports them. A project with its own root `Cargo.toml` gets no
   starting program from `languages/rust`, and one with its own root
   `package.json` no starting package from `workspaces/typescript`, since it
   may be outside the project's own workspace. A project with an app of its own,
   a `package.json` in a folder of `apps/`, gets no starting app, such as
   `apps/web/` of `apps/browser-react`, but everything else of the layer. `add` reports
   the files it left out.
3. Writes `.project-template.json` with the newest commit of this repository
   that changed `layers/`, and the project's layers, and removes the old
   marker.
4. Runs `bun install` at the root when it wrote a `package.json` there or in
   the workspace, as `create` does. `bun.lock` is then one of the paths that
   must have no uncommitted changes. When the install fails, what `add` wrote
   stays: undo it, fix the cause and run `add` again.
5. Runs the project's `bin/dev verify` when it has the `tooling` layer, which
   installs the tools' packages first. In a project that had a root `Cargo.toml` of
   its own, the lint check fails while a crate has no `[lints]` table. Give
   each crate `[lints]` with `workspace = true`, also one with lints of its
   own, which the check accepts although it misses the template's lints. When
   the root `Cargo.toml` has `[workspace.lints]` tables of its own, move their
   lints out of the tables that the template's block also has, since Cargo
   refuses a table given twice.

   In a project that had TypeScript code at its root before
   `workspaces/typescript`, `verify` fails until:
   - each folder of TypeScript code has a `tsconfig.json`, and the files are
     formatted (`node_modules/.bin/oxfmt`) and pass lint, for which the project's
     `.oxlintrc.json` may turn off the rules it has not taken yet;
   - a `vitest.config.ts` of its own lists `./vitest.*.config.ts` in `projects`,
     an `.oxlintrc.json` of its own extends `./.oxlintrc.base.json` and ignores
     `tools/`, and an `.oxfmtrc.json` of its own ignores what
     `layers/workspaces/typescript/.oxfmtrc.json` ignores;
   - an `[install]` table of its own in `bunfig.toml` goes, since the template's
     block has one and TOML allows a table once. Tables such as
     `[install.cache]` stay;
   - each package in `libs/` that the `workspaces` list finds has its path
     below `libs/`, joined with hyphens, as its name without the scope;
   - code outside a folder imports it as "Folders and imports" in the TypeScript
     code style says: a folder that others import from has an `index.ts`, and they
     import the folder.

   In a project that takes `apps/browser`, the `workspaces` list in the root
   `package.json` must match `libs/testing/page-test` and each app, such as the
   `apps/web/` that `apps/browser-plain` or `apps/browser-react` starts. Without
   that, the install or the type check fails.

   In a project that takes `apps/browser-react` and has React code already, lint
   fails until the code passes the rules for React, or the project's
   `.oxlintrc.json` turns off the ones it has not taken yet. `add` refuses, and
   writes nothing, when that file has no `extends` list to add the rules to.

It commits nothing.

### `bin/dev layers`

Lists each layer: its path, its purpose, the layers it requires and its
starting files.

### `bin/dev unfilled <path>`

Lists the fill marks that the starting files of the project at `<path>` still
hold, as `file:line: mark`, and exits 1 when any is left. It reads the layers
from the project's marker, and looks for the marks in each layer's starting
files that are Markdown or TOML. Other formats are not searched until they
are added to the table in `tools/src/fill-marks.ts`.
The `create-project` skill runs it to find what is left to fill in.

### `bin/dev sync [paths...] [--only <names>] [--check]`

Brings the layers' later changes into the projects that use them.

Which projects it syncs:

- Without paths, the projects from Archon's `arc projects local` that have
  the marker file `.project-template.json`, or the old
  `tools/project-tooling.json`.
- With paths, the folders given, with or without a marker. A project with
  no marker gets one that lists the `tooling` layer.

What it changes in each project, for every layer its marker lists:

- It overwrites the owned files and folders.
- It writes the layers' parts of the merged files, and keeps the project's
  own.
- It never touches the starting files.

So an existing project's `verify`, a starting file, stays as it is. Change it
by hand when:

- it has its own lint step for `tools/`: remove that step, which the `tooling`
  layer's lint in `tools/checks.json` makes redundant;
- it does not run the steps of `tools/checks.json`: make it run them, or
  `tools/` is not linted with the type-aware rules and the report of unused
  disable comments.

The check of imports may also need changes by hand:

- in the project's own `no-restricted-imports` overrides, remove the patterns
  copied from the old `.oxlintrc.base.json` and those that the check of imports
  covers, such as between pages. Keep patterns for other rules of the project.
  Remove an override that is then empty, or that only turns the rule off when
  nothing sets it any more, and each disable comment for the rule that lint then
  reports as unused, also in `tools/`;
- give a folder that code outside imports from an `index.ts` that exports what
  others use, or move what is shared out of it.

In a folder that a layer owns, sync deletes the files that the layer lacks. It
does not delete a whole owned folder, or a file listed by itself, that the
layer's `sync.json` stops listing, such as a folder that moved in the template.
Whoever syncs the project deletes it by hand.

A project with `apps/browser` also changes these by hand. Before the sync, since
its `verify` fails without it:

- the `workspaces` list in its root `package.json`, a starting file, must match
  `libs/testing/page-test`, such as with `libs/*/*`.

After the sync, on its branch or in the worktree that it keeps:

- its own docs that name `libs/page-test` name `libs/testing/page-test`;
- the `libs/page-test/` folder, which the layer does not own, is deleted;
- its own files that name `@project-template/page-test` name
  `@project-template/testing-page-test`, such as `apps/web/`'s `package.json`,
  its `playwright.config.ts` and its page test's import.

Then run `bun tools/src/typescript/main.ts install`, and commit `bun.lock` with
these changes.

A project with `workspaces/typescript` that groups its packages in `libs/` adds
`libs/*/*` to its `workspaces` list, unless the list finds them already.

A project with `workspaces/typescript` whose package names in `libs/` differ
from their paths below `libs/`, joined with hyphens, renames them, and each use
of them, or its `verify` fails. It then runs the same install and commits
`bun.lock` with the renames. A project with `languages/rust` renames its
crates in `libs/` the same way. No check reports them.

How it commits:

- Each changed project is synced in a new Git worktree in a temporary folder.
  The worktree is on a new branch `sync-project-template-<commit>`, made from
  the project's `main` or `master` branch.
- In the worktree, sync runs `bun install` where a `package.json` changed, in
  `tools/` or at the root, runs the project's `bin/dev verify`, when it has the
  `tooling` layer, and commits, each changed `package.json` with its
  `bun.lock`.
- Sync a project while no other `verify` of it runs when its checks use
  something that only one run can have at a time, such as a fixed port.
  Otherwise either `verify` can fail, because sync does not detect the other
  one.
- The project's own checkout stays untouched. Sync leaves the branch in the
  project for you to merge, and removes the worktree.
- When a step fails, the worktree stays with the synced files uncommitted,
  and sync prints its path.
- A Rust project whose root `Cargo.toml` is a single crate gets
  `[workspace.lints]` there in place of `[lints]`. Its `verify` then fails in
  the lint check, because the crate does not inherit the lints, and the
  worktree stays. The project's agent finishes there: it moves the crate to
  `apps/cli/`, makes the root `Cargo.toml` a workspace as
  `layers/languages/rust/Cargo.toml` shows, adds `[lints]` with
  `workspace = true` to the crate, makes it take `rstest` with
  `rstest.workspace = true`, runs `bin/dev verify` and commits.
- This repository is a project too. Sync applies to it in the checkout that
  runs, on its current branch, never on `main` or `master`. When a layer's copy
  of another layer's files, such as the tooling layer's copy of the TypeScript
  rules or base files, differs from its source, sync first makes it equal and
  commits that, so that the marker records the commit with the refreshed
  copies. Before that commit it runs the refusals of this repository's own
  sync, so a refused sync of this repository leaves no refresh commit.
- A check, and a sync that leaves this repository out, do not refresh the
  copies. When a copy differs from its source, they refuse, write nothing
  and name the copies that differ, so `bin/dev sync .` comes first. A check
  exits with code 1.

With `--check`, sync writes nothing. It checks each other project's main
branch as a sync would, and exits with code 1 when a project differs.

### `bin/dev update-deps [--only <names>] [--check]`

Moves the layers' pinned versions to the newest ones that the `tooling`
layer's three-day `minimumReleaseAge` allows: the npm packages in every layer's
`package.json`, also in its `catalog`, and the `languages/rust` layer's Rust
version. The template has one version of each package: a package that several
layers pin moves in all of them, and `verify`, `layers` and every command that
reads the layers refuse two versions of one. It:

1. Finds the new versions: the packages' with Bun, and Rust's newest stable
   release in <https://static.rust-lang.org/manifests.txt>, the list that the
   Rust Forge documents in
   [The Rust Release Channel Layout](https://forge.rust-lang.org/infra/channel-layout.html).
   The list gives a release's day, so its age counts from the end of that
   day, in UTC. The Rust version never moves down. When the list cannot be
   fetched or read, `update-deps` fails and changes nothing.
2. Runs every check that the sync needs, and when a version outside the
   `tooling` layer moves, the check that `verify-layers` runs, with all the new
   versions. When one fails, nothing is written or committed.
3. Updates the layers' `package.json` files, `layers/tooling/tools/bun.lock`
   and `layers/languages/rust/rust-toolchain.toml`, and commits those that
   changed on the current branch, which must not be `main` or `master`.
4. Syncs the projects, always including this repository, so each one takes
   the new pins.

With `--check`, it changes nothing, lists the newer versions, Rust's among
them, and exits with code 1 when there is any.

### `bin/dev verify-layers`

Checks every layer in a new project, with the checks of the language, workspace
and app layers, which `bin/dev verify` of this repository does not run. It
makes a throwaway project of every layer under `layers/` in
`.scratch/temp/layers-check/`, runs that project's `bin/dev verify`, removes the
project, whether it passed or failed, and exits with `verify`'s status. It reads
the layers as they are in the checkout, committed or not.

A project takes only one of the layers that start the same file, so the check
may take several projects: the first takes every layer that fits, and each
layer left out gets a further one, with only that layer and those it requires.
They run one after the other, and the first failure ends the check.

It needs what the languages' checks need: `rustup`, which installs the pinned
Rust version when it is missing, network, which also gives the headless browser of
the page tests, and the time of a build. Run it after a change to a language,
workspace or app layer or to how the layers' checks run.

## After `create`

In the project:

1. Fill the marks in the starting files (`bin/dev unfilled <path>` lists
   them), and commit the result (after `create`, as the second commit, on
   `master`, so that the first commit stays the plain template that passed
   `verify`).
2. Add the project's own commands.
3. Write the project's specifics in `tools/docs/conventions/project.md`.
4. Make `bin/dev verify` the project's required check.
5. If the project runs Oxlint or oxfmt from its root without the
   `workspaces/typescript` layer, which already does this, leave `tools/` out of
   those runs. Add that rule to the project's root `AGENTS.md`, where an agent
   that changes the root's lint or format configuration reads it.
6. Push it, with `git push -u origin master`, once the marks are filled and
   committed.

A project moved onto the template by hand, or taken with `add`, follows steps
1 to 5. When it had an `AGENTS.md` already, `add` kept it, so copy into it,
from `layers/base/AGENTS.md`, the rule that says to read the conventions and
the paragraph on `docs/glossary.md`.

Why `tools/` stays out of root runs:

- `bin/dev verify` lints and formats `tools/` with the owned configurations.
- An Oxlint run over the whole project leaves `tools/` out only with both
  `/tools/**` in the root file's `ignorePatterns` and
  `--disable-nested-config`, as in the `workspaces/typescript` layer. With the
  pattern alone, Oxlint still lints `tools/` with the owned
  `tools/.oxlintrc.json`. With the flag alone, it lints `tools/` with the root
  file, and reports what the owned file allows.
- A root oxfmt run leaves `tools/` out so that only the owned `.oxfmtrc.json`
  formats it.
