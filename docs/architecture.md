# Architecture

This repository holds the template's layers and the program that applies
them. The layers are data; the program reads them, and `create`, `add` and
`sync` write them into projects.

## Parts

- `layers/`: the layers. Each folder with a `sync.json` is a layer, and its
  files sit at the paths they have in a project. The layers are `base` (README,
  AGENTS.md, architecture notes, glossary, backlog, general conventions),
  `tooling` (`bin/dev` and `tools/`), `languages/typescript` and
  `languages/rust` (their conventions, for TypeScript the base compiler options,
  lint rules and unit test configuration, and for Rust the Cargo workspace's
  configuration, starting program and checks), and `workspaces/typescript` (a
  TypeScript monorepo: its root package, versions, starting package and checks),
  `apps/browser` (apps whose pages run in a browser: Vite and the page tests),
  `apps/browser-plain` (a starting page without a framework), and
  `apps/browser-react` (React's compiler options, lint rules and conventions, and a
  starting page with React). A layer's
  `sync.json` says which of its files are owned, starting or merged, and which
  layers it requires.
- `tools/`: the Bun package behind `bin/dev`, written in TypeScript. It
  reads the layers (`src/template.ts`, `src/layers.ts`), plans the files a
  project gets (`src/project-files.ts`, `src/owned-copies.ts`,
  `src/merge.ts`), and runs the commands `create`, `add`, `sync`,
  `update-deps`, `layers`, `unfilled`, `repo create`, `verify` and
  `verify-layers`. Its modules are listed in `tools/docs/conventions/project.md`.
- `bin/dev`: the entry point of the tools. This repository is itself a
  project of the `tooling` and `base` layers, so its `bin/dev` and most of
  `tools/` are copies of `layers/tooling/`, which `bin/dev sync .` keeps
  equal.
- `.project-template.json`: this repository's marker, listing its layers and
  the template commit it was last synced with.
- `.scratch/`: work in progress, such as the backlog, designs and delivery
  queues.

## Dependencies

- The layers depend on each other only through `requires`: `tooling` and
  `languages/typescript` require `base`, `languages/rust` requires `base` and
  `tooling`, `workspaces/typescript` requires those two and
  `languages/typescript`, `apps/browser` requires all of those but Rust's, and
  `apps/browser-plain` and `apps/browser-react`, of which a project takes one,
  require `apps/browser` and all that it requires. The
  layer check refuses a cycle or an unknown layer.
- The tooling layer holds copies of the TypeScript rules, compiler options
  and lint rules from `languages/typescript`, since `tools/` is TypeScript in
  every project. `bin/dev sync .` refreshes the copies from their sources, and
  `verify` checks that they are equal.
- `workspaces/typescript` has a program of its own in a project's
  `tools/src/typescript/`, which its checks start. It uses only the tooling
  layer's `tools/src/bootstrap/`, for the links to the libraries and for running
  programs, and `bin/dev` does not import it. This repository has no copy, so
  only `verify-layers` runs its tests. `apps/browser` has one in the same way, in
  `tools/src/browser/`. Its page tests also use a package of the workspace that the
  layer owns, `libs/testing/page-test/`. Its name,
  `@project-template/testing-page-test`, holds no project's name, since an owned
  file has no placeholders.
- The tooling layer's `tools/src/imports/` checks the import paths of a whole
  project. It uses `oxc-parser`, which the layer pins in `tools/package.json`,
  and the tooling layer's `tools/src/bootstrap/`, and `bin/dev` does not import
  it.
- The programs in `tools/src` depend on the layers only as data read from
  `layers/`, through the checks in `src/layers.ts`. They know three layers
  by name: `tooling`; `languages/rust`, for Cargo's rules on a project's name,
  for the starting program that `add` leaves out of a project with its own
  `Cargo.toml`, and for the pinned Rust version, which `update-deps` moves from
  Rust's list of releases at `static.rust-lang.org`; and
  `workspaces/typescript`, for the starting package that `add` leaves out of a
  project with its own `package.json`. `add` finds a starting app by its
  `package.json` in `apps/`, whichever layer it comes from, and leaves it out of a
  project with an app of its own. The programs read the npm
  versions in every layer's `package.json`, of which the template allows one
  per package, and install a project's root packages whenever they write a
  `package.json` there, whichever layer it comes from. They also read the
  starting files for `{{name}}`: `add` applies the name rule of the package
  `<name>-tooling`, which refuses a leading dot, only when a starting
  `package.json` takes the name, so `.meta` can take layers that start none.
  The layers do not depend on the program, except that a project's `bin/dev`
  is the tooling layer's own file.
- The app that `apps/browser-react` starts uses the `@mrzli-jslib/controls` library,
  which the workspace's install links from its checkout.
- The merge of a list into a JSON file with comments, such as a project's
  `.oxlintrc.json`, uses the package `jsonc-parser` to find the list in the text.
  It is a dependency of this repository's `tools/` only.
- The `@mrzli-jslib/cli` library, linked into `tools/.links/` from its
  checkout, declares the commands and completes them in the shell.
