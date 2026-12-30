import type { Command } from '@mrzli-jslib/cli';

// The declaration of bin/dev: its commands, their options and arguments, and
// the texts of their help, as @mrzli-jslib/cli reads them. run-dev.ts maps
// each command to the code that runs it. Declarations only: building one runs
// nothing.

const verify = {
  name: 'verify',
  summary: 'Run all the required checks',
  description:
    "Run, in order, sync --check on this repository, which checks that its copies of what its layers own and merge equal the layers', that each layer's copy of another layer's files equals its source, and that every layer is sound, git diff --check on the worktree and the index, the format check, the type check, the tests, the checks of the layers in tools/checks.json, lint among them, and the template's own verify in a new project copied from the base and tooling layers under .scratch/temp/template-check/. Stops at the first that fails, and exits with its status.",
  options: {},
  arguments: { kind: 'positionals', positionals: [] },
} as const satisfies Command;

const verifyLayers = {
  name: 'verify-layers',
  summary: 'Check every layer in a new project, with its checks',
  description:
    "Create a throwaway project from every layer under layers/, in .scratch/temp/layers-check/, run its bin/dev verify, which runs the checks of the language, workspace and app layers too, and remove it, whether it passed or failed. Exits with verify's status. A project takes only one of the layers that start the same file, so each layer that does not fit into the project gets a further one, with only that layer and those it requires. The projects run one after the other, and the first failure ends the check. Reads the layers as they are in this checkout, committed or not.\n\n" +
    'It is not a part of verify, because it needs the toolchains of the languages, such as rustup, which installs the pinned Rust version when it is missing, network, which also gives the headless browser of the page tests when it is missing, and build time. Run it after a change to a language, workspace or app layer or to how the checks of the layers run.',
  options: {},
  arguments: { kind: 'positionals', positionals: [] },
} as const satisfies Command;

const layersOption = {
  long: 'layers',
  description:
    'Every layer of the project, as comma-separated paths below layers/, such as base,tooling,languages/rust. It names each layer, including those that another requires.',
  value: { kind: 'text' },
  placeholder: 'layers',
  required: true,
} as const;

const visibilityChoices = ['private', 'public'] as const;

const repoDescriptionOption = {
  long: 'description',
  description: "The project's one-sentence description, which is also the GitHub description.",
  value: { kind: 'text' },
  placeholder: 'text',
  required: true,
} as const;

export const create = {
  name: 'create',
  summary: 'Create a new project from the template layers',
  description:
    "Create the project at <path>, which must not exist yet, from the template's layers named by --layers. The last two folders of <path> are the project's owner and name, such as ~/projects/personal/<owner>/<name>: the owner folder must exist, and the name is lowercase letters, digits, dots, hyphens and underscores, at most 206 characters. With the layer languages/rust, the name must also be one that Cargo accepts: no dot, no digit at the start, no strict or reserved Rust keyword that Cargo refuses, such as match, and not build, deps, examples, incremental or test. A list of layers that lacks a layer that one of them requires is refused, naming it, and so is one with two layers that start the same file. Nothing is implicit.\n\n" +
    "Runs in three stages. First the checks, which write nothing, so a failure changes nothing: the path, the name, the layers and their requirements, this repository having no uncommitted or ignored files under layers/, and with --repo, the GitHub CLI (gh) logged in and no GitHub repository of that name. Then the local project: the layers' files with {{name}}, {{owner}} and {{description}} filled in and the fill marks left for the create-project skill, the marker file .project-template.json, git init on the branch master, the new project's bin/dev verify when it has the tooling layer, and its first commit. A failure removes the unfinished folder, so the same command can run again, and the output of verify stays printed. Last, with --repo, the GitHub repository as repo create makes it; a failure keeps the local project and says to run repo create when the GitHub repository was not created, or how to set origin when only that failed. Pushes nothing: push once the starting files are filled in.",
  options: {
    layers: layersOption,
    description: repoDescriptionOption,
    repo: {
      long: 'repo',
      description:
        'Then create the GitHub repository <owner>/<name> with this visibility and set origin, as repo create does.',
      value: { kind: 'choice', choices: visibilityChoices },
      placeholder: 'visibility',
      required: false,
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'path',
        description: 'The new project: a folder that does not exist, in its owner folder.',
        value: { kind: 'path' },
        required: true,
      },
    ],
  },
} as const satisfies Command;

export const repoCreate = {
  name: 'create',
  summary: 'Create the GitHub repository of a local project and connect it',
  description:
    "Create the GitHub repository <owner>/<name> of the local project at <path>, owner and name from the last two folders of <path>, with the visibility and the description given, and set the project's origin remote to its SSH address. Clones and pushes nothing.\n\n" +
    'Checks first, and changes nothing when a check fails: the project is a Git repository with no origin remote yet, the GitHub CLI (gh) is logged in, and the owner has no repository of that name. Reports each step.',
  options: {
    visibility: {
      long: 'visibility',
      description: 'Whether the repository is private or public.',
      value: { kind: 'choice', choices: visibilityChoices },
      placeholder: 'visibility',
      required: true,
    },
    description: repoDescriptionOption,
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'path',
        description: 'The project, an existing Git repository.',
        value: { kind: 'path' },
        required: true,
      },
    ],
  },
} as const satisfies Command;

export const repo = {
  name: 'repo',
  summary: 'Work on the GitHub repository of a project',
  description: 'Work on the GitHub repository of a local project.',
  epilogue: 'bin/dev repo <command> --help describes a command.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'command',
    heading: 'Commands',
    commands: [repoCreate],
  },
} as const satisfies Command;

export const add = {
  name: 'add',
  summary: 'Add layers to an existing Git repository',
  description:
    "Add the template's layers, comma-separated paths below layers/, to the Git repository at <path>, which may have layers already: its marker file .project-template.json lists them, and a repository with no marker has none. Refuses, and writes nothing, a layer the project has already, a layer whose requirements the project's layers and the list lack, two layers that start the same file, among the project's and the list's, a repository with uncommitted changes in the paths add writes, and a name that does not fit create's name rules. It applies the rule that serves the package name <name>-tooling, which refuses a leading dot and a name over 206 characters, only when it would write a package.json that takes the name, such as the tooling layer's tools/package.json: without one, the name may start with a dot, as .meta does. It refuses a name that Cargo rejects only when it would write a Cargo.toml that takes the name.\n\n" +
    "Writes the owned files and the layers' parts of the merged files, such as the block in .gitignore, of all the project's layers, as a sync would, and the starting files of the layers added that the project lacks, with its name, its owner (the folder above it) filled in, and a fill mark for the description. Keeps the starting files the project has, and reports them. A project with its own root Cargo.toml gets no starting program from languages/rust, and one with an app of its own, a package.json in a folder of apps/, no starting app, such as the page of apps/browser-plain. Add reports the files it left out. Writes .project-template.json with this repository's commit and the layers, replacing the old tools/project-tooling.json, then runs the project's bin/dev verify, which installs the packages from the lockfile first, when it has the tooling layer, and exits with its status. Commits nothing in the project.",
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'path',
        description: 'The project, an existing Git repository.',
        value: { kind: 'path' },
        required: true,
      },
      {
        name: 'layers',
        description: 'The layers to add, as comma-separated paths below layers/.',
        value: { kind: 'text' },
        required: true,
      },
    ],
  },
} as const satisfies Command;

export const layers = {
  name: 'layers',
  summary: "List the template's layers",
  description:
    'List each layer of the template, with its path below layers/, its purpose, the layers it requires and its starting files, which are the files a project owns after it takes the layer.',
  options: {},
  arguments: { kind: 'positionals', positionals: [] },
} as const satisfies Command;

export const unfilled = {
  name: 'unfilled',
  summary: "List the fill marks left in a project's starting files",
  description:
    "List the fill marks that the starting files of the project at <path> still hold, as path:line: mark, and exit 1 when any is left. The project's marker file .project-template.json names its layers, and each layer's sync.json names its starting files. A mark is <!-- fill: … -->, on one line of a Markdown file or inside a string in a TOML file, as the table of formats in fill-marks.ts defines; a file of another format is not searched. The create-project skill runs it to find what it has left to fill in.",
  options: {},
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'path',
        description: 'The project.',
        value: { kind: 'path' },
        required: true,
      },
    ],
  },
} as const satisfies Command;

const onlyOption = {
  long: 'only',
  description:
    'Comma-separated project folder names, such as trading-app,trading-lab, instead of all of them.',
  value: { kind: 'text' },
  placeholder: 'names',
  required: false,
} as const;

export const sync = {
  name: 'sync',
  summary: 'Sync what the layers own and merge into each project',
  description:
    "Make each project's files equal to what the layers that its marker file .project-template.json lists give it, as each layer's sync.json under layers/ says: the owned files and folders, such as the tooling layer's configuration, tools/AGENTS.md, src/dev.ts and src/bootstrap/; the owned fields and entries of merged JSON files, such as tools/package.json, and the items that layers add to a list in one, such as extends in .oxlintrc.json; and the block between the project-template begin and end comments of merged text files, such as .gitignore. The project keeps everything else, such as its own dependencies, its lines outside a block, and its starting files, which sync never touches. It removes the files of an owned folder that the layers lack. A project whose layers require a layer it lacks gets a note, and its layers are still synced.\n\n" +
    'Projects are the local repositories that arc projects local lists and that have the marker file, or the old tools/project-tooling.json: all of them, or those that --only names. Folders given as arguments are synced instead, with or without a marker, so that a project moved onto the template by hand gets its first one. A project with the old marker or none has the tooling layer; its sync writes .project-template.json listing it and removes the old marker.\n\n' +
    'Each other project is synced without touching its checkout: in a new Git worktree in a temporary folder, on a new branch sync-project-template-<commit> from its main branch (main or master), with the files written, the marker recording the newest commit of this repository that changed layers/, and with the tooling layer, its lockfile updated by bun install when package.json changed and its bin/dev verify, then a commit. On success the worktree is removed and the branch stays in the project. When a step fails, the worktree stays with the synced files uncommitted, and sync reports its path; clearing the temporary folder loses them, and git worktree prune in the project then removes the stale entry. A project whose sync branch exists already, or that has both main and master or neither, is refused.\n\n' +
    "This repository is a project too. It is synced in the checkout that runs, on its current branch, which must not be main or master, and only the paths that sync writes must be clean. When a copy that one layer holds of another layer's files differs from its source, such as the tooling layer's copy of the TypeScript rules or lint rules, sync first makes it equal and commits that, so that the marker records the commit with the refreshed copies. Before that commit it runs the refusals of this repository's own sync, so a refused sync of this repository leaves no refresh commit. A check, and a sync that leaves this repository out, refuse and write nothing while a copy differs from its source, and name the copies: run sync on this repository first.\n\n" +
    'Refuses, and writes nothing, when this repository has uncommitted or ignored files under layers/, or when a layer is unsound. A failing project does not stop the others, and makes sync exit 1.',
  options: {
    only: onlyOption,
    check: {
      long: 'check',
      description:
        "Write nothing, run only Git's reading steps and arc projects local, list the projects that differ, and exit 1 when any does. Another project is checked as a sync would find it: on its main branch's commit, not its checkout, and it fails when a sync would refuse it. This repository is checked in the checkout that runs. A marker file behind the template's newest commit is not, nor a note on a required layer that a project lacks.",
    },
  },
  arguments: {
    kind: 'positionals',
    positionals: [
      {
        name: 'path',
        description: 'A project folder, instead of the projects that arc finds.',
        value: { kind: 'path' },
        required: false,
        repeating: true,
      },
    ],
  },
} as const satisfies Command;

export const updateDeps = {
  name: 'update-deps',
  summary: "Update the layers' pinned versions and sync the projects",
  description:
    "Move the npm packages that the layers' package.json files pin, also in a catalog, to the newest versions that the tooling layer's bunfig.toml allows: exact pins and its minimum release age. Updates those files, and regenerates layers/tooling/tools/bun.lock with Bun. Moves the Rust version in layers/languages/rust/rust-toolchain.toml to the newest stable release that is as old as the same minimum release age, from the list of releases at https://static.rust-lang.org/manifests.txt, and never down. Commits the files on the current branch, which must not be main or master. Then syncs the projects as sync does, always this repository among them, which takes the new pins into each project with its bun install, its verify, and its own branch and commit. A project's own dependencies stay as they are.\n\n" +
    'Refuses, and changes nothing, when any check that the sync needs fails first, such as when this repository has uncommitted or ignored files under layers/, or when the list of Rust releases cannot be fetched or read. When a version outside the tooling layer moves, the check that verify-layers runs must pass with all the new versions before anything is written or committed, which needs what verify-layers needs. A failing project, including a failed verify, is reported at the end without stopping the rest, and makes it exit 1.',
  options: {
    only: {
      ...onlyOption,
      description: `${onlyOption.description} It limits the projects that are synced, not the template, and this repository is always synced.`,
    },
    check: {
      long: 'check',
      description: 'Change nothing, list the newer versions, and exit 1 when any exists.',
    },
  },
  arguments: { kind: 'positionals', positionals: [] },
} as const satisfies Command;

export const devProgram = {
  name: 'bin/dev',
  summary: "The project's commands",
  description: "The project's commands.",
  epilogue: 'bin/dev <command> --help describes a command.',
  options: {},
  arguments: {
    kind: 'subcommands',
    placeholder: 'command',
    heading: 'Commands',
    commands: [verify, verifyLayers, create, repo, add, layers, unfilled, sync, updateDeps],
  },
} as const satisfies Command;

export type DevProgram = typeof devProgram;
