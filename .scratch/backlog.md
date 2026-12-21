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
The user set the order on 2026-12-21: first `trading-data`, then `.meta` and
the libraries (item 9), then these two. The review also decides whether they
take a layer for their main language: Python (item 2) or TypeScript for the
lab, C++ (item 3) for the app. The user also asked whether front-end and back-end
projects should get layers of their own, such as one that brings Vitest with
its settings, packages and checks. Decide it with the lab, from its
`apps/*/fe` and `libs/fe` and `libs/be`, and from the libraries' `universal`
and `react` types. Both projects still have the template's version
from before it had layers. So does `.meta`, the third project that syncs
from the template, which is item 11.

What is known already:

The trading app and the trading lab add the `base` layer at their next sync
(`bin/dev add <path> base`). Until then their `tools/` point to the general
rules in `docs/conventions/shared/base/`, which they lack. After their next
sync, each also drops the lines of `tools/.gitignore` and `.gitignore` that
the template's block now holds, outside the block. Each also copies
into its own `AGENTS.md` the rule in `layers/base/AGENTS.md` that says to
read the conventions, since `add` and `sync` leave that file as it is.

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
and `update-deps`, and its own copy of the general and TypeScript rules. The
proposal, for the user to design next: the library layers move here, as
layers on top of `base` and `languages/typescript`, and `.meta` keeps only what
spans the libraries, such as linking, dependency checks, renames, bringing
branches together and packing.

- **Agreed on 2026-12-21, the first step:** `.meta` takes the general and
  TypeScript rules from here, and keeps only its library rules
  (`.scratch/notes/conventions-library-rules.md`). The rest, moving the
  library layers, is not decided yet. The work in `.meta` and the libraries
  goes to the live session in their parent folder,
  `~/projects/personal/mrzli-jslib`, not to a session in `.meta`.
- **Agreed on 2026-12-21:** the shared TypeScript rules name no test runner.
  The `tooling` layer's own rules say Bun's, and the library rules Vitest.
  This is the step for now. Once layers for kinds of project exist, such as
  front-end and back-end ones (item 4), each names its test runner with its
  settings and packages, and the library rules drop theirs.
- **Order, agreed on 2026-12-21:** the shared rules first; then the trading
  lab (item 4), whose work gives `languages/typescript` what a whole
  TypeScript project needs; then the move of the library layers, if it still
  pays.
- To settle: files that are starting files here and owned in a library, such
  as `AGENTS.md`; libraries have no `bin/dev`; the rule on which type of
  library may use which; whether creating a library stays a `.meta` command.
- `.scratch/investigations/library-layers-fit.md` says how well they fit: the
  files well, the commands badly. It lists the decisions still open, and
  recommends only the first step until `languages/typescript` has a root
  `package.json`.

## 11. Bring `.meta` up to date with the template

`~/projects/personal/mrzli-jslib/.meta` is a project of the template too: its
`tools/project-tooling.json` names `6af6303`, from before the template had
layers. Do not sync it yet. The hub session of the `trading-data` effort holds
this work until the user has decided on item 9, and then writes one handoff
for `.meta` with that decision, the move of its conventions and the two
problems below. `.scratch/investigations/library-layers-fit.md` has the
evidence.

- **A sync would overwrite two of its files.** The `tooling` layer owns
  `tools/src/checks.ts` and `tools/test/checks.test.ts` since `299c604`, and
  `.meta` has other code at both paths. It must rename its two first.
- **It cannot set up the libraries on a new machine.** In fresh clones,
  `bin/dev libs setup --only cli` stops because `assert` is not set up, and
  the command that it suggests, `libs setup --only assert`, stops the same
  way. The first libraries must be linked and installed by hand.
