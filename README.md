# Project Template

A template for projects, in layers that a project takes and keeps up to date:

- `base`: what every project has: `README.md`, `AGENTS.md`,
  `docs/architecture.md`, `.scratch/backlog.md`, the general conventions in
  `docs/conventions/shared/base/`, and the ignored temporary folders in
  `.gitignore`.
- `tooling`, which requires `base`: `bin/dev`, one command for the project's
  development tasks, and `tools/`, the Bun package behind it. The commands
  are declared once with `@mrzli-jslib/cli`. It reads them, writes their
  help, and completes them in the shell through Archon.
- `languages/typescript`, which requires `base`, and `languages/rust`, which
  requires `base` and `tooling`: each language's shared conventions in
  `docs/conventions/shared/<language>/`.

## Requirements

- Bun and Git.
- The `@mrzli-jslib` libraries and `.meta`, checked out at
  `~/projects/personal/mrzli-jslib`.
- `arc` (Archon's command), for `sync` and `update-deps` only.

## Repository layout

| Path | Contents |
| --- | --- |
| `layers/<layer>/` | A layer's files, at their paths in a project. A folder without a `sync.json` only groups layers. |
| `layers/<layer>/sync.json` | The layer's purpose and requirements, the files it owns and keeps owning, the starting files the project owns after setup, and the files it merges its parts into. |
| `bin/dev`, `tools/` | This repository's own tooling, itself a project of the `tooling` layer. |

Run `bin/dev verify` to check this repository and the layers.

## How a project takes a layer

A layer's files come in three kinds:

- Owned files and folders: sync overwrites them, and removes a file of an
  owned folder that the layer lacks.
- Starting files: copied once, then the project's own; sync never touches
  them. Their placeholders `{{name}}`, `{{owner}}` and `{{description}}` are
  filled in when they are copied. Marks such as
  `<!-- fill: the project's purpose -->` are left for the `create-project`
  skill to fill.
- Merged files: the layer owns parts of them, and sync keeps those current:
  - in a JSON file, such as `tools/package.json`, the fields and object
    entries the layer names, keeping the project's own;
  - in a text file, such as `.gitignore`, the block between a
    `# project-template begin` line and a `# project-template end` line, in
    the file's comment syntax. The begin line says that edits inside the
    block are overwritten. The project's lines outside it stay.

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

### `bin/dev init <path> --description <text>`

Sets up the `base` and `tooling` layers in an existing Git repository. It:

1. Copies the layers' starting files that the repository lacks, with the
   placeholders filled in: the folder name, the folder above it as the
   owner, and the description. It keeps the starting files the repository
   has, such as its own `README.md`, and reports them.
2. Writes the owned files and the layers' parts of the merged files, such as
   the block in `.gitignore`.
3. Writes `.project-template.json` with the newest commit of this repository
   that changed `layers/`, and the two layers.
4. Runs the new project's `bin/dev verify`, which installs the packages
   first.

It commits nothing. It refuses a repository that has `bin/dev`, `tools/` or
`.project-template.json`, or that has uncommitted changes in the paths it
writes.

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
- It copies `tools/docs/conventions/shared/` from `.meta`'s base template.
- It never touches the starting files.

How it commits:

- Each changed project is synced in a new Git worktree in a temporary folder.
  The worktree is on a new branch `sync-project-template-<commit>`, made from
  the project's `main` or `master` branch.
- In the worktree, sync runs the project's `bin/dev verify`, when it has the
  `tooling` layer, and commits.
- The project's own checkout stays untouched. Sync leaves the branch in the
  project for you to merge, and removes the worktree.
- When a step fails, the worktree stays with the synced files uncommitted,
  and sync prints its path.
- This repository is a project too. Sync applies to it in the checkout that
  runs, on its current branch, never on `main` or `master`.

With `--check`, sync writes nothing. It checks each other project's main
branch as a sync would, and exits with code 1 when a project differs.

### `bin/dev update-deps [--only <names>] [--check]`

Moves the `tooling` layer's pinned dev dependencies to the newest versions
that its three-day `minimumReleaseAge` allows. It:

1. Updates `layers/tooling/tools/package.json`.
2. Regenerates `layers/tooling/tools/bun.lock`.
3. Commits both on the current branch, which must not be `main` or `master`.
4. Syncs the projects, always including this repository, so each one takes
   the new pins.

## After `init`

In the project:

1. Fill the marks in the starting files, and commit the result on a branch.
2. Add the project's own commands.
3. Write the project's specifics in `tools/docs/conventions/project.md`.
4. Make `bin/dev verify` the project's required check.
5. If the project runs Oxlint or oxfmt from its root, leave `tools/` out of
   those runs. Add that rule to the project's root `AGENTS.md`, where an agent
   that changes the root's lint or format configuration reads it.

A project moved onto the template by hand follows the same steps.

Why `tools/` stays out of root runs:

- The owned `tools/.oxlintrc.json` is type-aware. An Oxlint run from the root
  fails on a type-aware configuration nested in `tools/`.
- A root oxfmt run leaves `tools/` out so that only the owned `.oxfmtrc.json`
  formats it.
- `bin/dev verify` lints and formats `tools/` with the owned configurations.
