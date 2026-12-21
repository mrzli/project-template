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
lab, C++ (item 3) for the app. Both projects still have the template's version
from before it had layers.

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

## 9. One template system for projects and libraries (proposed)

The `mrzli-jslib` libraries get their files from a second template system in
`~/projects/personal/mrzli-jslib/.meta`, with its own layers, `create`, `sync`
and `update-deps`, and its own copy of the general and TypeScript rules. The
proposal, for the user to design next: the library layers move here, as
layers on top of `base` and `languages/typescript`, and `.meta` keeps only what
spans the libraries, such as linking, dependency checks, renames, bringing
branches together and packing.

- A first step that is useful alone: `.meta` takes the general and TypeScript
  rules from here, and keeps only its library rules
  (`.scratch/notes/conventions-library-rules.md`).
- To settle: files that are starting files here and owned in a library, such
  as `AGENTS.md`; libraries have no `bin/dev`; the rule on which type of
  library may use which; whether creating a library stays a `.meta` command.
- `.scratch/investigations/library-layers-fit.md` says how well they fit: the
  files well, the commands badly. It lists the decisions still open, and
  recommends only the first step until `languages/typescript` has a root
  `package.json`.
