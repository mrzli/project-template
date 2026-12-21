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
The order agreed on 2026-12-21: `trading-data` first, then the lab, and the app
at any time. The review also decides whether they take a layer for their main
language: Python (item 2) or TypeScript for the lab, C++ (item 3) for the app.
Both projects still have the template's version from before it had layers.

`.scratch/investigations/trading-lab-fit.md` says what the lab needs and which
layers its files justify. It lists the decisions that are open.

Agreed on 2026-12-21:

- The lab takes the small update first: the current tools and `base`.
- `languages/typescript` holds what every TypeScript project needs, with
  Vitest. A `react` layer on top holds what pages need. There is no back-end
  layer, since it would be empty today.
- For later, from the user: there will be more kinds of TypeScript project than
  these, as the libraries have several types already. The layers must allow
  adding them.
- To settle in the design: a monorepo, such as the lab, with packages of its
  own in `libs/`, and a library in a repository of its own have different
  root files. The layers must serve the first without shutting out the second.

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
and `update-deps`. The proposal: the library layers move here, as
layers on top of `base` and `languages/typescript`, and `.meta` keeps only what
spans the libraries, such as linking, dependency checks, renames, bringing
branches together and packing.

- **Done on 2026-12-21, the first step:** `.meta` and the libraries take the
  general and TypeScript rules from here, and `.meta` keeps only its library
  rules. `.meta` is a project of the template with the `base`, `tooling` and
  `languages/typescript` layers. The rest, moving the library layers, is not
  decided yet. The work in `.meta` and the libraries goes to the live session
  in their parent folder, `~/projects/personal/mrzli-jslib`.
- **Agreed on 2026-12-21:** the shared TypeScript rules name no test runner.
  The `tooling` layer's own rules say Bun's, and the library rules Vitest.
  This is the step for now. Once `languages/typescript` brings Vitest with its
  settings and packages (item 4), its rules name it, and the library rules
  drop theirs.
- **Order, agreed on 2026-12-21:** the trading lab (item 4), whose work gives
  `languages/typescript` what a whole TypeScript project needs; then the move
  of the library layers, if it still pays.
- To settle: files that are starting files here and owned in a library, such
  as `AGENTS.md`; libraries have no `bin/dev`; the rule on which type of
  library may use which; whether creating a library stays a `.meta` command.
- `.scratch/investigations/library-layers-fit.md` says how well they fit: the
  files well, the commands badly. It lists the decisions still open, and
  recommends waiting with the rest until `languages/typescript` has a root
  `package.json`.
