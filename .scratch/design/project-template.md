# Design: the general project template

Working record for the design the hub's effort asks for. The decisions from
the effort's handoff (layout under `layers/`, owned, starting and merged
files, the marker listing layers and the template commit, the `create`,
`add` and `sync` commands) are agreed. This record adds the details.

## `create`

### Agreed

- **Arguments:** `create <path> --layers <layers> --description <text>
  [--repo private|public]`, modeled on `.meta`'s `libs create`.
  - The GitHub owner and the name come from the path's last two folders
    (`~/projects/personal/<owner>/<name>`). It refuses a path that does not
    fit. This replaces the handoff's `create <path> <owner>/<name>`, which
    stated the name twice.
  - `--description` is required: one sentence, the GitHub description.
  - Without `--repo`, only the local project is made: the layers' files, the
    marker, `bin/dev verify`, and a first commit on `master`, Git's default
    and every repository's branch today.
  - `--repo private|public` then runs `repo create`. The value carries the
    visibility, since the user's repositories are both private and public,
    unlike the libraries, which are all public.
  - No `--push`, unlike `libs create`: right after `create` the starting
    files are still unfilled, so pushing then is the wrong order. The
    project is pushed with `git push -u origin master` once they are filled.
    A library's template is complete after `libs create`, so its `--push`
    stays.
  - The `create-project` skill commits its filled starting files as a second
    commit, so the first commit is the plain template that passed verify.
- **`repo create <path> --visibility private|public --description <text>`:**
  creates the GitHub repository of an existing local project and sets
  `origin`, as `libs repo create` does. It pushes nothing. `create --repo`
  runs the same code. The description is passed again, since a project has
  no file to read it from.
- **`--layers`:** comma-separated layer paths under `layers/`, such as
  `base,tooling,languages/rust`. Each layer's `sync.json` lists the layers
  it requires, and the list names every layer: `create` refuses a list that
  lacks a required layer, and names it. Nothing is implicit, so a project
  has one spelling, and the marker lists exactly the layers given.

- **Order and failures,** as in `libs create`, in stages:
  1. Checks that write nothing: the path does not exist, its owner folder
     does, the name is valid, the layers exist and their requirements are
     met, the template is clean, and with `--repo` GitHub is logged in and
     has no repository of that name. A failure changes nothing.
  2. The local project: the layers' files, the name filled in, the marker,
     `git init`, `bin/dev verify`, the first commit. A failure removes the
     unfinished folder, so the same command can run again, and verify's
     output stays printed.
  3. With `--repo`, `repo create`. A failure keeps the local project and
     says to run `repo create`.
  The README documents this.

## Layers

### Agreed

- **Place:** a layer's files sit under `layers/<path>/` at their project
  paths, beside its `sync.json`. Two layers may not own or start the same
  path; the template's own check refuses it.
- **`sync.json`:** `description` (one line, the layer's purpose),
  `requires` (layer paths), `owned` (`files`, `folders`), `starting`, and
  `merged`.
- **Listing:** `bin/dev layers` prints each layer's path, description,
  requirements and starting files.
- **Placeholders:** `create` fills `{{name}}`, `{{owner}}` and
  `{{description}}`. Starting files the `create-project` skill writes carry
  marks such as `<!-- fill: the project's purpose -->`, which `create`
  leaves for the skill to find and replace.
- **Merged files,** of two kinds, kept up to date by `sync`:
  - JSON: the fields and object entries a layer owns, as `tools/package.json`
    today, with several layers allowed to own parts of one file.
  - Text with a marked block: the layers' lines sit between marker comments
    in the file's comment syntax, such as `# project-template begin` and
    `# project-template end`, combined in `requires` order. `sync` rewrites
    only the block; the project's lines outside it stay. The opening
    comment says that edits inside are overwritten. A text format without
    comments cannot be merged; its layer owns the whole file.
  - Reason over copying text files once: later layer changes then reach
    every project, which is what `sync` is for.
  - A merged text entry in `sync.json` names its `source` explicitly, such
    as `{ "path": ".gitignore", "source": "gitignore.lines", "comment": "#" }`,
    so a source that Git or another tool would read in place, such as a
    live `.gitignore`, sits under a name nothing reads. Every other layer
    file stays at its project path. The layer check refuses a layer file
    named `.gitignore`. Chosen over a naming convention such as `dot-`
    prefixes, which would be a hidden rule.
- **Checks:** a layer lists its checks as data in the merged JSON file
  `tools/checks.json`, one entry per layer that it owns, such as
  `"languages/rust"` with `cargo fmt --check`, `cargo clippy` and
  `cargo test`. Each check is a step: a name, a folder and a command. The
  tooling layer's `verify` runs its own checks, then each layer's entry in
  `requires` order, then the project's. `sync` keeps the entries current.
  The tooling layer has an entry too, with its lint of `tools/`: the lint
  flags belong with the owned `tools/.oxlintrc.json`, so a sync must bring
  both together.
  A check that must be computed stays in the project's own `verify`.
  Existing projects add the run of `tools/checks.json` to their `verify`
  when they adopt the template.

## Conventions

### Agreed

- `.meta`'s three shared conventions files are split by scope, since most
  of their text is about TypeScript libraries:
  - general rules (design, data and state, comments, what docs say, what a
    test covers) go to the `base` layer;
  - TypeScript rules go to a new `languages/typescript` layer;
  - Rust rules are written new for `languages/rust`;
  - rules only for libraries stay in `.meta`, whose libraries then take
    `base`, `languages/typescript` and its own layer.
- Each layer owns whole files in a folder of its own, so `sync` overwrites
  them without merging: `docs/conventions/shared/base/`,
  `docs/conventions/shared/typescript/`, `docs/conventions/shared/rust/`.
  Everything under `shared/` is the template's; the project's own rules sit
  beside it in `docs/conventions/`.
- The tooling layer's `tools/` is TypeScript in every project, so the
  tooling layer owns a copy of the TypeScript rules in
  `tools/docs/conventions/shared/typescript/`. The template keeps one
  source, and its verify checks that the copy equals it.
- The user reviews the split and the Rust rules on a branch.
- Rust rules, from the split's review: a table of test cases gives each case
  its own test through `rstest`'s `#[case]`, a dev dependency of the Rust
  layer; type parameters take descriptive names without a `T` prefix, such
  as `Item`, as Rust's idiom outranks the base rule; and the layer's lint
  settings enforce the written rules where a lint exists (`unsafe_code`
  denied, so that a project can allow it on one item only, with
  `#[expect(unsafe_code, reason = "…")]`, `clippy::allow_attributes_without_reason`,
  `clippy::mod_module_files`, `pedantic` as warnings, warnings
  denied in verify).

## `unfilled`

### Agreed

- `bin/dev unfilled <path>` reads the project's marker for its layers, finds
  each layer's starting files, looks for that format's fill mark in each,
  lists the marks left, and exits 1 when any is. The `create-project` skill
  runs it instead of searching itself, so the template owns both the marks
  and the check. The marks sit in Markdown starting files, and the
  description's also in a TOML one, in practice.

## The marker file

### Agreed

- `.project-template.json` at the project root, since a project without
  the tooling layer has no `tools/`. Only `create`, `add` and `sync` write
  it: `{ "commit": "<template commit>", "layers": ["base", "tooling", ...] }`.

### Listed choices, refined while building

- The projects with `tools/project-tooling.json` (this repository, the
  trading app and the lab) have it replaced by the new marker, listing only
  `tooling`, at their next sync, on the usual sync branch. They join `base`
  later with `add`. Until then `sync` reports that `tooling` requires `base`
  and still syncs `tooling`.
- The names from the old repository name follow the new one: the sync branch
  `sync-project-template-<commit>`, the sync commit message, and the restart
  variable.

## The first layers

### Agreed

- `base`, `tooling`, `languages/typescript` and `languages/rust` are built
  first. `languages/python` and `languages/cpp` wait in the backlog until
  the lab or the trading app joins.

### Listed choices, refined while building

- `base`: owns `docs/conventions/shared/base/` and a `.gitignore` block
  (`/.scratch/temp/`, `/.claude/worktrees/`, and the root's `.env` files but
  not their templates); starts `AGENTS.md`,
  `README.md` (`{{name}}`, `{{description}}`), `docs/architecture.md`,
  `docs/glossary.md` (`{{description}}`) and `.scratch/backlog.md`, with fill
  marks for the skill.
- `tooling`, requiring `base`: today's `template/`, `tools/checks.json`, a
  `.gitignore` block, and the copy of the TypeScript rules in `tools/`.
- `languages/typescript`, requiring `base`: owns
  `docs/conventions/shared/typescript/`; the rest comes when a TypeScript
  project needs it.
- `languages/rust`, requiring `base` and `tooling`: owns
  `docs/conventions/shared/rust/`, `rustfmt.toml` and
  `rust-toolchain.toml`; starts `Cargo.toml` and `src/main.rs`; merges a
  `.gitignore` block (`/target/`) and its `tools/checks.json` entry.

## `add`, `sync` and `update-deps`

### Agreed

- `add <path> <layers>`, the same comma-separated list as `create`: writes
  the layers' owned and merged files and the marker; keeps a starting file
  the project already has and reports it; refuses a layer the project has
  or one whose requirements are missing; runs verify and commits nothing.
  It replaces `init`.
- `sync` works as today: it finds projects by `.project-template.json` and
  syncs every layer the marker lists (owned files, JSON parts, text blocks),
  never starting files.
- `update-deps` stays, on the tooling layer's pins and the Rust
  layer's pinned Rust version.

## For the implementation

- The README documents `create`, `repo create`, the layers with the listing
  command, purpose lines and fill marks, and `create`'s failure behavior.
  The `create-project` skill treats the README as the authority and is
  checked against it and the real command before it merges.
