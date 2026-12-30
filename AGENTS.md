# project-template

The template for projects, in layers. The `base` layer holds what every
project has, such as its README and backlog. The `tooling` layer holds a
project's development tooling: `bin/dev`, one command for the project's
tasks, and `tools/`, the Bun package that implements it with
`@mrzli-jslib/cli`. Any project can use it. The `@mrzli-jslib/*` libraries
do not: their tooling lives in `~/projects/personal/mrzli-jslib/.meta`.

## Layout

- `layers/` holds the layers. A folder with a `sync.json` is a layer, named
  by its path below `layers/`, such as `tooling`; a folder without one only
  groups layers. A layer's files sit in its folder at the paths they have in
  a project, such as `layers/tooling/bin/dev`.
- A layer's `sync.json` lists them:
  - `description` is the layer's purpose, on one line, and `requires` lists
    the layers a project with it must have too.
  - `owned` `files` and `folders` are owned. The template keeps owning them,
    and a sync overwrites them in each project.
  - `starting` files are copied once, then the project owns them. Their
    placeholders are `{{name}}`, the project's repository name, `{{owner}}`
    and `{{description}}`. In a `.toml` file, a placeholder must stand inside
    a basic string (`"…"`), for which its value is escaped. Fill marks,
    HTML comments whose text starts with `fill:`, such as
    `fill: the project's purpose`, stay for the `create-project` skill to
    fill.
  - `merged` files take the layer's parts, which a sync keeps current: in a
    `json` file, the owned fields and object entries, as in
    `tools/package.json`, and items added to its `lists`, as to `extends` in
    `.oxlintrc.json`; in a `text` file, the layer's lines in a block
    between `<comment> project-template begin` and
    `<comment> project-template end` lines, such as `.gitignore`'s. Each
    `text` entry names its `source`, the layer file that holds the lines,
    such as `{ "path": ".gitignore", "source": "gitignore.lines",
    "comment": "#" }`, under a name that no tool reads in place; no layer
    file is named `.gitignore`, and the check refuses one. Several layers
    may merge into one file, in `requires` order.
- Two layers may not own or start the same path, and the check refuses it.
  Only two layers that no layer needs together may both start a path. A
  project takes only one of them, and `create` and `add` refuse both.
- This repository is itself a project of the template, with the `base` and
  `tooling` layers. Its owned files, such as `bin/dev`, most of `tools/` and
  `docs/conventions/shared/base/`, are copies of those layers', and
  `.project-template.json` is its marker. Read `tools/AGENTS.md` before
  changing `bin/dev` or `tools/`.

## Rules

- Read `docs/conventions/shared/base/` before changing code, tests or
  documentation.
- Change an owned file in its layer first, commit it, then copy it to this
  repository's own copy, in `bin/dev`, `tools/` or
  `docs/conventions/shared/base/`, with `bin/dev sync` (or copy it by hand
  and check with `bin/dev sync --check`). Never change only the copy.
- A file added to a layer goes into its `sync.json` in the same change.
- `layers/tooling/tools/` holds copies of three things in
  `layers/languages/typescript/`: `docs/conventions/shared/typescript/`,
  `tsconfig.base.json` and `.oxlintrc.base.json`. Edit the source and commit
  it, then run `bin/dev sync .`, which refreshes the copies and commits them.
  `bin/dev verify` checks that each copy equals its source.
- A marker records the newest commit of this repository that changed
  `layers/`, which may sit on a branch other than the main one. Bring a
  branch whose commits were synced into other projects into the main branch
  by fast-forwarding, so that those commits keep their hashes. If it must be
  rebased, run `bin/dev sync` on those projects again afterward.
- Work in progress goes in `.scratch/`. Transient files go in
  `.scratch/temp/`, which Git ignores.

## Coordinating with other projects

Send work for `mrzli-jslib/.meta` or any `@mrzli-jslib/*` library to the one
session in their parent folder, `~/projects/personal/mrzli-jslib`, never to a
session in `.meta` or in a library. That session owns all of those
repositories, although the folder itself is not a Git repository. If it is not
running, write the handoff for that folder.

## Checks

- `bin/dev verify` for every change. It also runs `sync --check` on this
  repository, which checks that every layer is sound, that the owned copies
  equal the tooling layer's, and that the tooling layer's copies of the
  TypeScript layer's files equal their sources. It also runs the template's own
  verify in a new project copied from the `base` and `tooling` layers under
  `.scratch/temp/template-check/`.
- `bin/dev verify-layers` too for a change to a language, workspace or app layer
  (one below `layers/languages/`, `layers/workspaces/` or `layers/apps/`), to how
  the layers' checks run, such as `src/checks.ts` or `src/verify.ts` in
  `layers/tooling/tools/`, or to `src/bootstrap/` there, which a workspace or app
  layer's program uses. It runs the verify of a new project of every layer, with
  those layers' own checks, so it needs `rustup`, network and build time.
