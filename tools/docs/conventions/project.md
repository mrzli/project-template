# The project's tools

This repository's own rules for its tools, beside the general ones in
`../../AGENTS.md`. This repository is itself a project of the template's
`tooling` layer in `layers/tooling/`, so its owned files are copies of the
layer's.

## Commands

- `bin/dev verify` runs, in order:
  1. `sync --check` on this repository: every layer is sound (as "The layers"
     below says), its owned files, owned folders and merged parts equal its
     layers', and each layer's file or folder that copies another layer's
     equals its source, as `LAYER_COPIES` in `src/layer-copies.ts` lists them.
     They are the tooling layer's copies, in its `tools/`, of
     `languages/typescript`'s `docs/conventions/shared/typescript/`,
     `tsconfig.base.json` and `.oxlintrc.base.json`. When one differs, the
     check fails and `bin/dev sync .` refreshes it from the source. It does not
     need `layers/` to be committed;
  2. `git diff --check` on the worktree and the index, the format check, the
     type check and the tests, then the steps of `tools/checks.json`, as the
     template's verify runs them. This repository's has the `tooling` layer's
     lint of `tools/` and check of imports, so that a sync brings them to every
     project;
  3. the template's own verify, in a new project copied from the `base` and
     `tooling` layers into `.scratch/temp/template-check/owner/project/`,
     beside a link `.scratch/temp/template-check/mrzli-jslib` to the owner
     folder, as `create` would set it up. It plans the copy as `create`
     does, so it fails where `create` would refuse the layers.

  It stops at the first that fails and exits with its status.

- `bin/dev verify-layers` makes a project of every layer under `layers/` as
  `verify` makes its copy, in `.scratch/temp/layers-check/`, runs that
  project's `bin/dev verify`, which runs the other layers' checks too,
  removes the project, also when a step fails or throws, and exits with
  `verify`'s status. A project takes only one of the layers that start the
  same file, so it may take several projects, which `everyLayerProjects` in
  `src/template-copy.ts` chooses: the first takes each layer in turn that
  fits with those taken, and each layer left out gets a further project, with
  only that layer and those it requires. They run one after the other, and
  the first failure ends the check. A project without `tooling` has no
  `bin/dev verify` to run. It reads the layers from the checkout, committed or
  not. An unsound layer fails it before it writes anything. It is no part of
  `verify`, because those layers' checks need `rustup`, network, which also
  gives the headless browser of the page tests, and build time.

- `bin/dev create <path> --layers <layers> --description <text> [--repo
  private|public]` makes a new project. A description that is not one line of
  text, and a list of layers with an empty item or a layer twice, are usage
  errors (exit 2). Stages, as README.md documents them:
  1. Checks that write nothing, all reported at once; a failure exits 1 and
     changes nothing: the path does not exist, its owner folder does, its
     last two folders give an owner and a name (lowercase letters, digits,
     dots, hyphens, underscores, at most 206 characters, so that
     `<name>-tooling` fits npm's 214), with `languages/rust` in the list the
     name is one that Cargo accepts (no dot, no digit at the start, no
     strict or reserved Rust keyword that Cargo refuses, and none of `build`, `deps`, `examples`, `incremental` and
     `test`, which `cargo new` refuses), every layer exists and every layer
     required by one in the list is in the list, no two layers in the list
     start the same file, a starting file is UTF-8
     text with no placeholder other than `{{name}}`, `{{owner}}` and
     `{{description}}`, a merged file can be merged, this repository has no
     uncommitted or ignored files under `layers/`, and with `--repo`, `gh` is
     logged in and the owner's listing (`gh repo list`, at most 1,000) has no
     repository of that name.
  2. The local project: the starting files with the placeholders filled in
     (escaped for a basic string in a `.toml` file; fill marks stay), the owned files and the layers' parts of the merged
     files as a sync would write them, `.project-template.json` with the
     template commit and the layers as given,
     `git init --initial-branch=master`, the install at the root (below) when
     it wrote a `package.json` outside `tools/`, `bin/dev verify` in the new project
     when the layers include `tooling` (its output stays on the terminal),
     `git add --all` and the first commit. Files get their modes as Git
     stores them. A failed step, or a thrown error, removes the whole new
     folder and exits with the step's status (1 for an error).
  3. With `--repo`, `createRepository` (below). A failure keeps the project,
     says to run `repo create` when the GitHub repository was not created,
     or how to set `origin` when only that failed, and exits with the step's
     status.
     The first commit's message is "Create the project from the
     project template", with no trailer.

- `bin/dev repo create <path> --visibility private|public --description
  <text>` creates the GitHub repository `<owner>/<name>` of the Git
  repository at `<path>` (owner and name from the last two folders), as
  `.meta`'s `libs repo create` does, with `gh repo create --private|--public
  --description=…` without cloning or pushing, then `git remote add origin
  git@github.com:<owner>/<name>.git`. Its checks change nothing: the path is
  a folder with `.git`, its path gives an owner and a valid name, it has no
  `origin`, `gh auth status` succeeds, and the owner's repository listing
  lacks the name (case ignored). A failed `gh repo create` says to check
  whether the repository exists before running again; a failed `git remote
  add` says how to set origin by hand. `create --repo` runs
  `createRepository`, the part after the checks, with the same messages.

- `bin/dev add <path> <layers>` adds layers to the Git repository at `<path>`.
  The project's layers are those of its marker, `tooling` for the old marker
  (replaced, and the old file removed), and none without a marker; an invalid
  marker is refused. It refuses, writing nothing: a project layer or a given
  layer the template lacks, a layer the project has, a given layer whose
  requirements the project's and given layers lack, two of the project's and
  given layers that start the same file, a path that is not an
  existing Git repository folder or without an owner folder, a name that does
  not fit `create`'s name rules (the rule that serves the package name
  `<name>-tooling`, which refuses a leading dot and more than 206 characters,
  applies only when it would write a starting `package.json` that takes the
  name, so that `.meta` fits without it), a name that Cargo refuses when it
  would write a starting `Cargo.toml` that takes the name, a starting file
  that cannot be filled, a root `package.json` without `workspaces`, or with a
  catalog inside it, when a layer adds a top-level `catalog`, and uncommitted
  changes in the paths it writes. It
  writes the owned files and merged parts of all the project's layers (the
  marker records one template commit for all), the starting files of the
  given layers that the project lacks (without the starting program of
  `languages/rust` when the project has its own root `Cargo.toml`, and the
  starting package of `workspaces/typescript` when it has its own root
  `package.json`, since they may be outside its workspace, and without a
  starting app, such as the page of `apps/browser-plain`, when the project has
  an app of its own, a `package.json` in a folder of `apps/`; it reports them
  as left out),
  `{{description}}` filled with a fill mark for the description, and the
  marker with the project's layers followed by the given ones. It runs the
  install at the root when it wrote a `package.json` outside `tools/`, and
  checks `bun.lock` for uncommitted changes then too. It runs the
  project's `bin/dev verify` when the project has `tooling`, exits with its
  status, and commits nothing.

- The install at the root (`src/root-packages.ts`), which `create`, `add`,
  `sync` and the checks of a template copy share: the bootstrap's
  `installWorkspace` links the libraries of the root package and of each
  package of its workspace, then `bun install` runs at the root without
  `--frozen-lockfile`, so that it writes `bun.lock`. `create`, `add` and the
  copies take the libraries from where the project's own `bin/dev` finds them,
  and `sync` from this repository's owner folder, as for `tools/`.

- `bin/dev layers` prints each layer sorted by path: its path, then its
  description, its requirements and its starting files, indented, `none` for
  an empty list.

- `bin/dev unfilled <path>` reads the project's marker (the old one means
  `tooling`; none or an invalid one fails), looks in the starting files of
  its layers for the fill marks of each file's format, prints
  `file:line: mark` for each, and exits 1 when any is left. The formats are
  the table `FILL_MARK_FORMATS` in `src/fill-marks.ts`: by extension, a
  one-line pattern each. `.md` and `.toml` share one, an HTML comment whose
  text starts with `fill:`, which in a TOML file stands inside a string; a
  file of another format is not searched.

- `bin/dev sync [paths...] [--only <names>] [--check]` brings each project
  equal to what its layers give it. When this repository is among the
  projects and it is no check, it first refreshes the layer copies that
  `LAYER_COPIES` lists, with a commit of their own on the current branch (it
  needs a branch other than main and master, and clean paths where it
  writes, which it checks against the refreshed layers first, so that a
  refused sync leaves no refresh commit), and then reads the template
  again, so that the sync's template commit includes the refresh. In a
  check, or when this repository is not among the projects, a copy that
  differs from its source makes it refuse, write nothing and name the
  copies that differ, whichever projects are included:
  - Projects: the folders given, each the top folder of a Git repository,
    with or without a marker file (so that a project moved onto the
    template by hand gets its first marker, and nothing else changes). With
    none, the local repositories that `arc projects local` lists and that
    have `.project-template.json` or the old `tools/project-tooling.json`.
    `--only` takes comma-separated folder names and limits either list; a
    name no project has is a usage error (exit 2).
  - Layers: those that the project's `.project-template.json` lists. A
    project with only the old marker, or none, has the `tooling` layer. A
    marker that is invalid, or lists a layer the template lacks, fails the
    project. A layer that requires a layer the project lacks gets a note in
    the report, and the project's layers are still synced; it is no
    difference to a check.
  - What it writes: the layers' owned files, the files of their owned
    folders (and removes the files of those folders that the layers lack),
    and the layers' parts of the merged files. A merged JSON file takes each
    layer's owned fields and object entries, in `requires` order, merged
    into the project's own as `.meta`'s `libs sync` merges a
    `package.json`; a field that the project lacks goes after the fields of
    the layers before it, so the layers' fields keep `requires` order. The
    items that a layer adds to a list go at the end of the project's list, and
    the rest of the text stays, comments included. A JSON file
    that is missing is made from the layers' parts, unless it is a starting
    file, which is a problem. A merged text file takes the layers' lines in
    its block, and keeps the lines outside it; a missing one is made of the
    block, unless it is a starting file, which is a problem.
    Files are compared and copied as bytes with their modes as Git stores
    them: 0o755 when any execute bit is set, otherwise 0o644, so the umask
    makes no difference. It never touches starting files.
  - The marker records the template commit: the newest commit of this
    repository that changed `layers/` (`git log -1 --format=%H --
    layers/`). Its layers equal the ones copied, because sync refuses, as
    `create` and `add` do, when `layers/` has uncommitted or ignored files. A commit
    outside `layers/`, such as a sync of this repository, does not move it,
    so a sync settles. The marker is written whenever it is missing or
    records another commit, and the run's other changes do not decide it.
    The old marker is removed whenever it is there.
  - Every other project is synced without touching its checkout, which may
    hold uncommitted work and any branch. Per changed project, in order:
    1. its main branch is the local `main` or `master`; it fails when it has
       both or neither, or when the branch
       `sync-project-template-<7-character commit>` exists already;
    2. `git worktree add --detach` of the main branch, by its full name
       `refs/heads/<name>` so that no tag can stand for it, in a new folder
       in the system's temporary folder (`sync-<name>-<random>/<name>`),
       where the sync is planned; with no change, the worktree is removed
       and no branch is made;
    3. `git switch -c` of the sync branch in the worktree; the files
       written; with the `tooling` layer, the folder
       `tools/.links/mrzli-jslib` with a link to each library that the
       written `package.json` links, which the worktree lacks, made by the
       bootstrap's `linkManifestLibraries`, and `bun install` in `tools/` when
       `package.json` changed, to bring `bun.lock` in line; the install at
       the root when a `package.json` outside `tools/` changed; with the
       `tooling` layer, the project's `bin/dev verify`; `git add` and
       `git commit` of the paths written, each `bun.lock` that an install
       updated among them;
    4. on success, `git worktree remove` and the temporary folder's removal.
       The branch stays in the project, for someone to merge.

    When a step of 3 fails or throws, the worktree stays with the synced
    files uncommitted on the branch, and sync reports its path. Clearing
    the system's temporary folder loses those files, and `git worktree
    prune` in the project then removes the stale worktree entry. A failure
    does not stop the other projects, and makes sync exit 1.

  - This repository is one of them (its main checkout in the list, or any
    path to it). It is synced in the checkout that runs, on its current
    branch, with no new branch or worktree, and its own uncommitted work
    stays: only the paths that sync writes must be clean, ignored files
    included. It refuses to commit on `main`, `master` or a detached `HEAD`.
  - `--check` writes nothing, runs only Git's reading steps and `arc
    projects local`, reports the projects that differ, and exits 1 when any
    differs. It predicts a sync: for every other project it reads the files
    committed on the main branch (`git ls-tree`, and `git cat-file
    --filters`, which converts them as a checkout would), not the
    checkout, and fails the project that a sync would refuse (both main
    branches or neither, or an existing sync branch). It does not need
    `layers/` to be committed. This repository is checked in the checkout
    that runs, as `verify` needs. A marker that is only behind the template
    commit is no difference; a missing one, or the old one, is.
  - Choice taken: `.meta`'s `libs sync` neither branches, verifies nor
    commits, so the worktree, the branch name and what a failed verify
    leaves behind are this repository's own.

- `bin/dev update-deps [--only <names>] [--check]`:
  1. resolves the newest versions of the registry packages that the layers'
     `package.json` files pin, in `dependencies`, `devDependencies`,
     `optionalDependencies` and a top-level `catalog`, all together with
     `bun update --latest --lockfile-only` in a throwaway folder that holds
     only those pins and the tooling layer's `bunfig.toml`, so exact pins and
     the three-day `minimumReleaseAge` apply (`link:`, `workspace:` and
     `catalog:` entries stay), and the newest Rust version for
     `layers/languages/rust/rust-toolchain.toml` from
     `https://static.rust-lang.org/manifests.txt`. The Rust Forge's page
     [The Rust Release Channel Layout](https://forge.rust-lang.org/infra/channel-layout.html)
     documents that list, the manifest of each release,
     `channel-rust-x.yy.z.toml`, and the folder of each day. The page calls
     itself incomplete and descriptive, so a list with no release in that
     form fails the run. The version is the highest whose day ended
     `minimumReleaseAge` ago or earlier, read from the same `bunfig.toml`,
     and it never moves down;
  2. with `--check`, reports `pkg: old → new`, and `Rust: old → new`, and
     exits 1 when any is newer;
  3. otherwise, runs every check that can refuse the sync first: the
     projects, the layers, `layers/` committed and clean, this
     repository on a branch other than `main` or `master`, and no
     uncommitted or ignored changes in the paths that this repository's sync
     of the new pins would write, with the layer copies refreshed;
  4. when a package of the tooling layer moved, regenerates
     `layers/tooling/tools/bun.lock` with
     `bun install --lockfile-only` in a throwaway folder (the stand-in
     project name `template` stands for `{{name}}` while Bun runs, and goes
     back);
  5. when a version outside the tooling layer moved, runs `verify-layers`'
     check on the layers with all the new versions, which are still only in
     memory, since this repository's own verify does not run those layers'
     checks. When it fails, nothing is written or committed;
  6. writes the changed files and commits them on the current branch;
  7. then runs `sync` on the projects, `--only` limiting them, and always on
     this repository, so that its own verify keeps passing. That takes the
     pins into each project with its own `bun install`, verify and commit.

  A project's own dependencies are left as they are, as the decision for the
  template says.

## The layers

The template is sound when:

- every file under `layers/` sits in a layer, no layer sits inside another,
  and each `sync.json` is valid;
- each layer's description is one line, and its requirements are layers
  that form no cycle;
- each layer's `sync.json` lists exactly its files: no file unlisted, no
  listed file or owned folder missing, no path listed in two roles (a
  merged file may be a starting file), and no listed path inside one of its
  owned folders; each text merge's source is a listed file that is no file of
  the project (not a path the layer owns, starts or merges into, and not in
  an owned folder); no file is named `.gitignore`, which Git would read in
  place;
- no two layers own or start the same path, and no layer has a path inside
  another layer's owned folder. The exception is a path that two layers both
  start, when no layer needs both, directly or through what it requires: a
  project takes only one of them;
- each `package.json` of a layer is a JSON object whose `dependencies`,
  `devDependencies`, `optionalDependencies` and `catalog` hold texts, no
  catalog is anywhere but at the top level, and the layers pin one version of
  each registry package;
- each merged JSON file of a layer has the fields, objects and lists it names,
  and its owned parts hold no placeholder; no two layers own the same field,
  object entry or list item of one file, and no layer owns a field whose entries
  another layer owns as an object, or whose items it adds as a list;
- each layer's lines for a text file's block are UTF-8 text with no line
  that marks a block and no placeholder, and the layers that merge into one
  text file mark its block with the same comment. A layer's file at a text
  merge's `source` is its lines, so a layer that also starts the file has
  the lines in a file of their own, and the project's file gets its block
  at the end, as a sync writes it.

## Changing an owned file

Change it in its layer, commit it, and run `bin/dev sync .` here (or copy it
by hand), or `sync --check` in `verify` fails. A layer's copy of another
layer's files needs no copy by hand: `bin/dev sync .` refreshes it first and
commits it, so the sync's marker records the commit with the refreshed copy.
The tooling layer's TypeScript is linted, type-checked and tested only
through the copy check, so run `bin/dev verify` after changing it.

## Modules

- `src/commands.ts`: the declaration of the commands.
- `src/run-dev.ts`: `runDev`, which reads the words and runs a command.
- `src/run-verify.ts`: the order of `verify`'s checks.
- `src/run-verify-layers.ts`: `verify-layers`.
- `src/verify.ts`: the steps that the template's verify also runs, and
  running steps.
- `src/project-target.ts`: what the commands take from the words: name and
  owner from a path, the description, the list of layers and its problems, and
  whether a name fits, with the leading dot that `add` allows when no package
  takes the name.
- `src/cargo-name.ts`: the project names that Cargo refuses for the starting
  program of the `languages/rust` layer.
- `src/starting-packages.ts`: which starting files of the layers that start a
  workspace or an app `add` leaves out.
- `src/repo.ts`: the policy of `repo create`: the `gh` and `git` steps and
  what their answers mean.
- `src/run-repo-create.ts`: `repo create`, and `createRepository`, which
  `create --repo` shares.
- `src/run-create.ts`: the order of `create`'s stages.
- `src/run-add.ts`: the order of `add`'s steps.
- `src/run-layers.ts`: `layers`.
- `src/run-unfilled.ts`: `unfilled`.
- `src/fill-marks.ts`: the fill marks of each file format, and finding them.
- `src/sync.ts`: the policy of `sync`: choosing projects, the branches it
  starts from and commits on, the branch and commit names, the reports.
- `src/run-sync.ts`: the order of `sync`'s steps, for one project and for all.
- `src/root-packages.ts`: the install of a project's packages outside
  `tools/`, with the links to the libraries.
- `src/places.ts`: what the commands take from the process.
- `src/layer-versions.ts`: the npm versions that the layers pin: reading them,
  the check that they agree, and writing new ones.
- `src/update-deps.ts`: the policy of `update-deps`: resolving the pins, the
  changes, the lockfile's name.
- `src/rust-version.ts`: the policy of the pinned Rust version: the list of
  releases, the choice of the version, and the new `rust-toolchain.toml`.
- `src/run-update-deps.ts`: the order of `update-deps`' steps.
- `src/layers.ts`: the layers: reading a `sync.json`, grouping the files
  under `layers/`, the check that the layers are sound, their requirements,
  and combining a project's layers into what they give it.
- `src/layer-copies.ts`: the layers' files and folders that copy another
  layer's, and the check that each equals its source.
- `src/template.ts`: reading the layers from `layers/`.
- `src/marker.ts`: the marker file, the old one, and what a sync changes in
  them.
- `src/template-commit.ts`: the template commit that the marker records,
  shared by `create`, `add` and `sync`.
- `src/merge.ts`: the merges of a layer's parts into a JSON file and into a
  text file's block.
- `src/files.ts`: files as bytes and modes.
- `src/project-source.ts`: reading a project's files from a checkout or a
  commit.
- `src/project-files.ts`: the files a project gets from its layers, which
  `create`, `add` and the template copy plan from, and whether one of them
  that a project lacks takes its name.
- `src/owned-copies.ts`: the comparison of a project's copies with what its
  layers give it.
- `src/template-copy.ts`: the verify of a new project copied from layers, for
  `verify` and `verify-layers`.
- `src/imports/`: the check of import paths between units and groups, the
  program behind the `imports` step of `tools/checks.json`, owned by the
  `tooling` layer.
- `src/effects.ts`: the real effects that `runDev` passes to the commands.

`test/oxlint-overrides.test.ts` tests no module. It runs Oxlint on files that
extend `languages/typescript`'s `.oxlintrc.base.json`, and fails when the
order of overrides that the template relies on changes. Oxlint does not
document that order. README.md's "The TypeScript base files" describes it.

`test/react-lint.test.ts` tests no module either. It runs Oxlint with
`apps/browser-react`'s `.oxlintrc.react.base.json`, and checks what the rules
report and what they let through.
