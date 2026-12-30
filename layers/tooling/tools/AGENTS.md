# The tools

`bin/dev` is the project's one command for its development tasks, and `tools/`
is its own package. Read `docs/conventions/project.md` before changing the
tools: it holds this project's commands, checks and exceptions to the rules
below.

## Owned files

The template in `mrzli/project-template` owns some of the files in `tools/`
and `../bin/dev`: those that the `sync.json` of its tooling layer,
`layers/tooling/sync.json`, lists as owned files and folders, and the
`package.json` fields and entries it merges. They include this file,
`../bin/dev`, the configuration files, `src/dev.ts`, `src/checks.ts`,
`src/bootstrap/`, `src/imports/`, `src/logged-runs/` and
`docs/conventions/shared/`, and the template's layers' entries in
`checks.json`. Another layer may own more, such as `workspaces/typescript`,
which owns `src/typescript/`, the program behind its checks. A sync from
`project-template` overwrites them. Do not edit them here. Change them in
`project-template` and sync.

Everything else is the project's own, such as `package.json`'s `name` and
`dependencies`, `bun.lock`, the program in `src/`, its tests, and
`docs/conventions/project.md`. `../.project-template.json` records the
`project-template` commit that the project was set up or last synced from,
and its layers. Only `project-template` writes it.

## How bin/dev starts

1. `bin/dev` runs `src/dev.ts` with Bun, without loading a `.env`, and with
   the `@mrzli-jslib/source` condition, so linked libraries resolve to their
   TypeScript source and need no build.
2. `src/dev.ts` checks Bun's version. When it is older than the minimum in
   `src/bootstrap/bun-version.ts`, `bin/dev` reports it and exits 1.
3. `src/dev.ts` removes from the environment Git's repository variables,
   those that `git rev-parse --local-env-vars` lists, such as `GIT_DIR`. Git
   sets some for its hooks and for the commands of `git rebase --exec`, and a
   Git command that inherits them acts on their repository, whatever folder it
   runs in. Everything from here on runs without them: the steps below, the
   commands, the programs they run and logged runs. When Git does not give the
   list, `bin/dev` reports it and exits 1. Then `src/dev.ts` finds the main
   checkout through Git's common folder, so a worktree finds it too, and the
   owner folder: `mrzli-jslib` two levels above the main checkout.
4. Except for the shell's completion, `src/bootstrap/` checks the install. It
   makes `.links/mrzli-jslib` a real folder that holds one symbolic link to
   each library linked as `link:.links/mrzli-jslib/<name>`, each to
   `<owner folder>/<name>`, and nothing else, after checking that each of
   those libraries exists and is set up. An old link at that path to the
   whole owner folder is replaced by the folder. The check deletes nothing
   but symbolic links, and reports a problem when the folder holds anything
   else. A package that links no library gets no folder and needs no owner
   folder. `src/bootstrap/links.ts` decides what to do in a pure function
   from what it finds, and does it through the effects. Then it runs
   `bun install --frozen-lockfile` when the packages are missing or came from
   another lockfile, manifest or checkout.
5. After an install, `src/dev.ts` runs the same words again in a new process,
   because Bun does not always find packages installed after it started. The
   new process finds them installed. If it would install again, it stops
   instead of looping. When `bin/dev` runs as the child of another with an
   IPC channel, the new process's messages go on to that parent.
6. `src/dev.ts` imports `src/run-dev.ts`, the project's program, only then,
   and calls its `runDev(input)`. The input holds all the process state that
   the commands may use (`src/bootstrap/dev-input.ts`) and the output.

`src/dev.ts` and `src/bootstrap/` import no package and nothing of the
project's code, because they run before the install. `test/dev.test.ts`
checks this.

## Commands

- `src/commands.ts` declares the commands once, for `@mrzli-jslib/cli`, which
  reads the words, writes the help and usage errors, and answers the
  completion. Declarations run nothing.
- `src/run-dev.ts` maps each command to the code that runs it, in the
  template through `runParsed` in `src/dispatch.ts`. Load a command's code
  only when it runs, so help and completion stay fast.
- Commands get typed values from `cli`. Never read the words by hand.
- A usage error, including a bare `bin/dev`, exits 2. Report a usage problem
  that the declaration cannot express with `cli`'s `usageError`.
- `bin/dev` declares `archon-completion: __complete` in its first 1,024
  bytes. Archon's completion runs `bin/dev __complete <words>`, discards
  standard error, and completes nothing on a nonzero exit.
- Never declare a command named `__complete`.
- A command whose full output goes to a log is a logged command. List its
  name in `loggedCommands` in `src/commands.ts`, written as const. `runParsed`
  then runs it in a child process (`src/logged-runs/`), with its output in
  `.scratch/temp/logs/<command>/`, the newest 20 kept, and the terminal shows
  only what the command reports and the log's path. A logged command prints
  its messages for the terminal through `reporter` from `logged-runs`, not
  through `console`, so that they reach the terminal in a logged run. Build
  the program with `withLoggedRuns(program, loggedCommands, { full: true })`
  to give each logged command a `--full` flag, which shows the whole output
  on the terminal too, and `runParsed` passes its value on.

## The layers' checks

`checks.json` holds the checks of the project's layers, as data. Each layer
with checks, such as `languages/rust`, owns an entry by its path: a list of
steps, each with a `name`, a `folder` relative to the project's root, and a
`command`, the program first, such as
`{ "name": "tests", "folder": ".", "command": ["cargo", "test"] }`. A step
that the others need, such as one that installs packages, also has
`"prepares": true`: it runs before all the others and alone. The others do not
depend on each other, so a project's `verify` may run them side by side. The
template's sync keeps the entries current, in the order of the layers'
requirements. `bin/dev verify` runs the checks that `src/verify.ts` holds for
the tooling, then every entry's steps, those that prepare first and otherwise
in the file's order, named `<entry>: <name>`, then the project's own checks,
which `src/verify.ts` adds after them. `src/checks.ts` reads the file, and
refuses a step with another field, an empty name or command, or a folder
outside the project. A check that must be computed goes in `src/verify.ts`, not
in `checks.json`. The format check leaves `checks.json` out, since the sync
writes it in its own layout.

The `tooling` layer's entry holds its lint of `tools/` and its check of
imports. They are here rather than in `src/verify.ts`, which the project owns,
so a sync brings them to every project: the lint's flags belong with the owned
`.oxlintrc.json`.

The check of imports, `src/imports/`, checks the paths of the relative imports
of the whole project, `tools/` included, as "Folders and imports" in
`docs/conventions/shared/typescript/code-style.md` states them. Its `index.ts`
exports `checkImports`, for a project's own command that checks another folder.

## Rules

- Read `docs/conventions/shared/typescript/` before changing code, tests or
  docs, with the general rules that it adds to in the project's
  `../docs/conventions/shared/base/`. The template keeps the TypeScript rules
  in its `languages/typescript` layer and copies them here.
- `tsconfig.json` and `.oxlintrc.json` extend `tsconfig.base.json` and
  `.oxlintrc.base.json`, the settings of all the template's TypeScript code,
  which it copies here from the same layer. They hold only what differs in
  `tools/`. The base file's `vitest` rules check only tests that import from
  `vitest`, so they report nothing here.
- Only an entry point reads process state. A layer's program for its checks,
  such as `src/typescript/main.ts`, reads the little it needs. `src/dev.ts`
  reads the rest: the arguments, the environment, which it passes down without
  Git's repository variables (above), the working folder, the system's
  temporary folder, the processor count, the script's location, the clock, the
  channel to a parent `bin/dev`, the stop signals and the exit event, ending
  the process, and Bun's version, which it only checks. It passes the others
  down in `runDev`'s input: the main
  checkout, found through Git, as `mainCheckout`, and the owner folder derived
  from it as `ownerFolder`, the temporary folder as `temporaryFolder`, the
  processor count as `processors`, the clock and the channel as `now` and
  `sendToParent`, the signals and the exit event as `events`, and ending the
  process as `exit`. `ignoringInterrupts` from `bootstrap` takes
  `input.events`.
- `runDev` builds the project's effects, such as running programs. Policy is
  pure: it takes values and returns values, and receives its effects as
  functions.
- Run programs with the bootstrap's runners, not `Bun.spawn`, so that a
  missing program gives a problem and status 127 instead of a thrown error.
  `runInherited` uses the terminal's input and output and gives
  `InheritedEnd`. `runCaptured(step, environment)` and
  `runPiped(step, environment, input)` give `CapturedEnd`: the exit code,
  the output and the errors, or the problem of a program that could not start.
  The ended form of both ends also holds the program's problem, such as
  `exit status 2` or `ended by SIGTERM`, or undefined when it succeeded, so
  report that rather than wording the exit code again.
  `runToFile(step, environment, file)` writes the output and the errors to
  the file, which it replaces, with the problem there when the program could
  not start, and gives `InheritedEnd`. It throws when it cannot open the
  file. `startProgram` is the base for other needs. A runner built on it
  makes its ended form with `endedEnd(status, signal)`, from the child's exit
  status and `signalCode`, and its not-started form with
  `notStartedEnd(end)`, from the `NotStarted` that `startProgram` gives,
  rather than by hand.
- `parseWorktreeList` from `bootstrap` parses the output of
  `git worktree list --porcelain -z` into `Worktree`s, the main worktree
  first. The project runs Git itself, with `--porcelain -z`, so that a path
  or a lock reason with a newline parses and a lock reason is not quoted.
- Import modules without `.ts` extensions. Oxlint checks this.
- When the project runs Oxlint or oxfmt from its root, leave `tools/` out of
  those runs. `bin/dev verify` lints and formats `tools/` with the owned
  configurations. Leaving `tools/` out of an Oxlint run needs both `/tools/**`
  in the root file's `ignorePatterns` and `--disable-nested-config`. With the
  pattern alone, Oxlint still lints `tools/` with the owned `.oxlintrc.json`.
  With the flag alone, it lints `tools/` with the root file, and reports what
  the owned file allows.
- Keep `options` out of `.oxlintrc.json`. An editor that runs Oxlint from the
  project's root reads the file as a nested configuration, in which Oxlint
  refuses them. The `lint` step of the `tooling` entry in `checks.json` passes
  their settings as flags, such as `--type-aware` and
  `--report-unused-disable-directives-severity=error`. A run in `tools/`
  without those two skips the type-aware rules and unused disable comments.
- A sync does not change a project's `verify`, in `src/verify.ts` unless the
  project moved it. When it has its own lint step for `tools/`, remove that
  step, which the one in `checks.json` makes redundant. When it does not run
  the steps of `checks.json`, make it run them: otherwise `tools/` is not
  linted with the type-aware rules and the report of unused disable comments.
- Pin dependencies exactly. `bunfig.toml` adds exact versions and admits only
  versions at least three days old. Commit `bun.lock`.
- Link a `@mrzli-jslib/*` library as
  `"@mrzli-jslib/<name>": "link:.links/mrzli-jslib/<name>"`. The bootstrap
  exports `linksFolder` and `libraryLink(name)`, which returns that link form,
  so project code names the folder and the form through them, not by hand or
  by importing `./bootstrap/links`. Never link the whole owner folder, because
  it holds the libraries, and a walk that follows symbolic links would never
  end.
- A project with a `package.json` at its root links libraries there, and in the
  packages of its Bun workspace, in the same form, relative to each package's
  own folder. `installWorkspace` from `bootstrap` makes all those links, which
  `bun install` needs first, and installs. Where the project's code needs the
  workspace's packages, take their folders from `workspacePackageFolders` there.
- The tools test with Bun's runner, through the package's `test` script. Tests
  import `describe`, `it` and `expect` from `bun:test`, and `expectTypeOf` for
  type tests from there too, in the ordinary test file. They are in `test/`,
  and the tools have one kind of test, so there is no `test/unit/`. A test file
  sits at the path of the source file it tests, such as `src/parse-float.ts` in
  `test/parse-float.test.ts`.
- A test that needs a Git repository makes it in a temporary folder with
  `initRepository` from `test/temporary-repository.ts`, not with `git init` of
  its own. A test run by `bun test` alone may have inherited `GIT_DIR`, with
  which `git init` changes that repository instead. A test that runs other Git
  commands in such a repository gives them an environment without Git's
  repository variables too.
- `bun test` needs `--conditions=@mrzli-jslib/source`, as the `test` script
  passes it. The script also gives each test 60 seconds, since a test that
  starts programs can pass Bun's default of 5 seconds while other checks run.
  The project's own tests step passes the same `--timeout`.

## Testing a change

- Run a changed command through `bin/dev`, and check its forwarded words,
  exit codes and failure paths.
- Test reading through `bin/dev` too: `--help`, an unknown option, an option
  given twice, and passed-on words. Usage errors exit 2.
- Run `bin/dev verify` before every commit.
