# What the trading lab gives the template

An investigation for backlog items 2, 4 and 9. It compares this repository at
`5ac0536` with `trading-lab` at `6c965805` and `mrzli-jslib/.meta` at
`49a7e08`. Paths that start with `lab/` and `.meta/` are in those two
repositories. The experiments ran in temporary copies, with Bun 1.5.0.

## Conclusion

- **The lab has no TypeScript back end.** `libs/be` and `apps/*/be` are Python
  (264 files, no TypeScript). The lab's own check rejects a TypeScript unit on
  the back-end side (`lab/tools/src/check-typescript.ts`, "a TypeScript unit is
  on the fe side"). "Front end and back end" is there a split by language.
- **One TypeScript layer and one React layer on top of it are justified.** A
  back-end TypeScript layer is not: no file would go in it.
- **The test runner does not separate the two sides.** The lab, both library
  types, `flashcards-fe` and `flashcards-be` all use Vitest. So the TypeScript
  layer names Vitest once. Only `tools/` uses Bun's runner.
- **Layers that only add files need no new format.** Two layers can each add
  files and `package.json` entries today. The missing part is in the commands:
  they install and update packages only in `tools/`.
- **The small update works,** with one bug in the way: the marker file fails
  the lab's format check, and so its `verify`.

**The first step:** fix the marker's layout here, then add `base` to the lab.
It is useful alone: the lab gets the current tools and the general rules, and
its `tools/AGENTS.md` stops pointing to rules that it lacks.

## 1. What the lab is

Prototypes for trading ideas, one page or command each. `bin/dev` runs
everything.

| Part | Contents | Language |
| --- | --- | --- |
| `apps/<name>/fe` | 7 pages: React, React Router, Tailwind, Vite | TypeScript, 441 files |
| `libs/fe/**` | 17 packages, one of which (`app/dev`) runs in Node | TypeScript, 397 files |
| `apps/<name>/be` | 8 servers and script sets | Python, 113 files |
| `libs/be/**` | 18 packages | Python, 151 files |
| `tools/` | `bin/dev`, the lab check, the API's generated types | TypeScript, 117 files, and 3 Python files |

- **Workspaces:** one Bun workspace with a catalog (`lab/package.json`), and one
  uv workspace (`lab/pyproject.toml`).
- **Between the sides:** only HTTP. `bin/dev api` writes the front end's types
  and zod checks from the Python records (`lab/tools/src/api-schema.ts`).
- **Checks:** `bin/dev verify` picks them by the changed files. For code it runs
  Ruff, Oxlint, Oxfmt, the lab check, the lockfiles, `tsc` for each unit,
  basedpyright, the API types, pytest for each Python unit, Vitest in Node and
  in Chromium, the Storybook build and each app's Playwright tests, most of them
  side by side (`lab/tools/src/verify.ts`, `checksOf`). The last three runs in
  its log took 162 to 183 seconds.

Configuration that a template could own, in whole or in part:

| Files | For |
| --- | --- |
| `tsconfig.base.json`, `.oxlintrc.json`, `.oxfmtrc.json`, `bunfig.toml`, the catalog | all TypeScript |
| `vitest.config.ts`, `.storybook/`, the browser's part of `tsconfig.base.json` | front end |
| `pyproject.toml`'s `[tool.*]` tables, `.python-version` | Python |

The lab's own: `vitest.setup.ts` (Temporal days), `libs/fe/app/dev` (ports,
fixtures, page tests), and all of `tools/src/` that the template does not own.

## 2. The small update

I ran `bin/dev add <copy> base` in a copy laid out as
`<root>/mrzli/trading-lab`. Its `verify` then stopped, since I had left out
`<root>/mrzli-jslib` to keep the page tests from running. I linked the folder
afterward and ran the checks below by hand.

| What | Result |
| --- | --- |
| Clashes with the lab's own files | none. `tools/src/checks.ts` and its test are new paths there. |
| Changed | 49 files: `.gitignore`, `bin/dev`, and 47 in `tools/`. Most change only the template's name in the first line. |
| Removed | the 3 old files in `tools/docs/conventions/shared/`, and `tools/project-tooling.json` |
| New | the marker, `tools/checks.json` (`{}`), `tools/src/checks.ts` and its test, 3 `base` rules, 3 TypeScript rules in `tools/`, and 2 starting files |
| Kept | `README.md` and `AGENTS.md` |
| `tools/`: types, lint, format, tests | pass, 405 tests (401 before) |
| Root Oxlint | passes |
| Root Oxfmt | **fails on `.project-template.json`** |

What needs work by hand:

- **The marker.** `markerText` (`tools/src/marker.ts`) puts each layer on a line
  of its own, and Oxfmt wants a short list on one line. After formatting it, the
  check passes and `bin/dev sync --check` still accepts the project. The next
  sync writes the old layout again and fails the lab's `verify`. So the fix
  belongs here: write the list on one line. A list longer than the project's
  line width would still differ, which four layers do not reach.
- **Two starting files duplicate the lab's docs.** Delete both in the same
  change, since a sync never brings them back:
  - `docs/architecture.md`, beside `docs/conventions/architecture.md`
  - `.scratch/backlog.md`, beside `docs/plans/backlog.md`

  Or move the lab's two files to the template's places. The `base` rules name
  those places, so otherwise the lab's `documentation.md` must state its own.
- **Repeated ignore lines:** `/.scratch/temp/` in `.gitignore`, and both lines of
  `tools/.gitignore`.
- **`AGENTS.md`** needs the rule to read `docs/conventions/shared/base/`.
- **Text that names the old template:** `docs/conventions/tooling.md`, "The
  tools' packages", and a comment in `tools/test/files.test.ts`.
- **The lab's backlog item 34** waits for this sync: `runTogether` takes the
  bootstrap's `notStartedEnd` and `endedEnd`.
- **`verify` does not run `tools/checks.json`.** With `base` alone the file is
  empty, so nothing is missed. It matters from the first layer with checks.

`add` and `sync` run the lab's full `verify`, because `.gitignore` and the
marker count as code. That includes the page tests on fixed ports, so no other
session may run them at the same time. A sync does it in a new worktree without
the lab's `bin/dev seed`, so it also installs both environments.

## 3. The TypeScript configuration

"Libraries" are `.meta/templates/`. "Tools" is `layers/tooling/tools/`.

| Topic | Same everywhere | Only for the browser or React | The lab's own |
| --- | --- | --- | --- |
| tsconfig | bundler resolution, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedIndexedAccess`, `noUnused*`, `noFallthroughCasesInSwitch`, `skipLibCheck`, `customConditions` | the DOM's `lib`, `jsx` | `paths` for one copy of React's types, the `@/` alias, `allowImportingTsExtensions` |
| Oxlint | `curly`, `no-null`, `no-case-declarations` | the `react` and `jsx-a11y` plugins and their rules | a short list without type-aware rules |
| Oxfmt | single quotes, sorted imports | `jsxSingleQuote`, `sortTailwindcss` | 140 columns. The others use the default, 100. |
| Vitest | Node tests, the `@mrzli-jslib/source` condition (not Tools) | the component and story projects in Chromium | one configuration for all units, the Temporal setup |
| Versions | `oxlint`, `oxlint-tsgolint`, `oxfmt`, `typescript`: equal in all three | 17 packages that the lab and `react` share; 10 differ by a small step, the lab always behind | a catalog, `lightweight-charts`, CodeMirror, Playwright's runner |
| Scripts | none | `test:component`, `test:stories`, `storybook` | none. `bin/dev` runs everything. The libraries have scripts and no `bin/dev`. |

What the experiments on the lab's front end show:

- **Compiler options:** with the libraries' target, `lib` plus DOM, `module` and
  `isolatedModules`, all 24 units type-check without an error. One base
  configuration fits.
- **The browser's part is real:** without the DOM's types, 22 of the 24 units
  fail, with 3,442 errors.
- **The lab breaks the shared rule on types.** Each app has one configuration
  for its source, tests and `e2e/`, so browser code sees Bun's types. Checked
  without them, the source of all 7 apps passes, so splitting them is cheap.
- **Lint is where they differ most.** With `react`'s Oxlint rules and their file
  patterns adapted to a workspace, the lab has 1,878 findings without the JSDoc
  rules:

  | Rule | Findings |
  | --- | --- |
  | `id-length`, 620 of them the names `x` and `y` | 924 |
  | `func-style` | 169 |
  | `explicit-function-return-type` | 144 |
  | `strict-boolean-expressions` | 97 |
  | `no-unsafe-type-assertion` | 83 |
  | `no-cycle`, in 50 files | 65 |
  | `consistent-return` | 65 |
  | all others | 331 |

  The JSDoc rules add 2,230 for missing `@param` and `@returns`.
- **Width:** 100 columns would reformat 622 of 919 files.

**The back end elsewhere.** `flashcards-be` is the only TypeScript server I
found, and no project of the template. It differs from everything above through
NestJS: decorators, emitted JavaScript, `nodenext`, pnpm. These would be a NestJS
layer's files, not a back-end layer's. Without NestJS, Node code differs from
the shared base by one line, `"types": ["node"]`.

## 4. The conventions

**Same meaning:** immutable data, `readonly` fields, closed sets and
discriminated unions, `undefined` over `null`, no enums, naming, function order,
braces, kebab-case, named exports, comments, no history in docs, code with
nothing only for tests, tables of cases, and effects read only at entry points.

**Conflicts:**

| Topic | Shared rule | Lab |
| --- | --- | --- |
| Tests | in a test folder, at the source's path | beside the source (`testing.md`): 178 test files, 32 in the browser, 38 stories |
| `index.ts` | names each export, no `export *` | 167 lines of `export *` |
| JSDoc | on every export that another package imports at that commit; since only in packages that other repositories use | a comment says what the code cannot. Its packages import each other, so the rule applies to all of them. |
| Case tables | `Example`, `EXAMPLES`, always a description | `input` and `expected`, a description "when needed" |
| Types where code runs | none from another place | Bun's in browser code |
| One-letter names | none at that commit; since allowed where clear, with no lint | none by its rules, 924 by the linter |

**Candidates for the shared rules:**

- For `base`: exact versions at least three days old; never print, log or commit
  a key; downloads are untrusted data, never executed.
- For `base`, with a tool to check them: an exception to a rule carries a marker
  with its reason; one unit wraps a third-party package that has its own
  concepts; `apps/` and `libs/`, where no app uses another and no library uses an
  app. The Rust layer has the same two folders.
- For `languages/typescript`: a package lists every package that its files
  import.
- For a React layer: the short "React" section of `frontend.md`, and its rules
  for stories. `.meta`'s `docs/conventions/react/` covers styling, tests and
  stories for a library, and needs its library-only parts split off.

**The lab's own:** the rest of `frontend.md` (pages, the store, dialogs, icons),
the ports, the fixtures, the API's shapes, entry points, look-ahead in
decisions, and an app's README.

## 5. Python

- **Setup:** Python 3.14, uv with one lockfile and one environment, `uv_build`, a
  `src/` layout with namespace packages, and exact versions.
- **Rules:** `lab/docs/conventions/python.md`.
- **Checks:** `uv lock --check`, `ruff check`, `ruff format --check`,
  basedpyright in strict mode with warnings failing, and pytest for each unit.

**What a layer would take:**

- Most of the `[tool.ruff]`, `[tool.pytest]` and `[tool.basedpyright]` tables
  (`lab/pyproject.toml` lines 52 to 85), except the values that name the lab's
  package and folders. Ruff's `extend` and basedpyright's `extends` are
  documented and let the project add its own to an owned file.
- The checks above, except pytest: a test there imports its neighbors by name, so
  each unit needs its own run.
- The rules on types, ignores, errors, records and style, about half of the
  file. Units, imports and the outside world need the lab's names taken out.
  Entry points and the API stay.

It is a small layer. The lab is the only Python project under
`~/projects/personal`.

**The versions of the tools** do not fit a merged part: they sit in a TOML array
(`[dependency-groups]`), and a text block cannot add to a table that the project
has. The block can own the whole table if the lab moves `pydantic` out of it.

**The check of which module may use which** has three parts in the lab:

| Part | File | Lines |
| --- | --- | --- |
| The rules, by group and side, for both languages | `tools/src/rules.ts` | 158 |
| The comparison: manifest with rules, then imports with manifest | `tools/src/check-python.ts`, `check-typescript.ts` | 586 |
| The facts, read from the code | `tools/src/python/facts.py`, `typescript-facts.ts` | 1,062 |

These files also hold the checks on the outside world, the file system and
records.

Three other projects have such a check: `trading-data` for Rust (`crate-uses.ts`
and `crate-rules.ts`), the trading app for C++ (`units.ts`, used by its lint),
and `.meta` by library type (`allowedDependencyTypes`). A shared form needs:

- **A neutral core:** units with their folders and the units that each one's
  manifest lists, plus a table of allowed uses. It returns the problems.
- **A reader for each language's manifests.** `crate-uses.ts` already keeps its
  table apart, but mixes Cargo's format into the comparison.
- **A table that the project owns.** The lab's is by group and `trading-data`'s by
  crate, so the core takes one answer: may this unit use that one.
- **The check of imports against the manifest,** for Python and TypeScript only.
  Rust's compiler does it.

## 6. The layers that the evidence supports

| Layer | Holds | Justified |
| --- | --- | --- |
| `languages/typescript` | the rules, `tsconfig.base.json`, `.oxlintrc.base.json`, `bunfig.toml`, a started `package.json` with catalog entries, Vitest and its Node project, the checks | yes: two library types and the lab |
| `react`, requiring it | `tsconfig.browser.base.json`, a React Oxlint file, Storybook, the browser test setup, about 17 catalog entries, the React rules | yes: the lab, `flashcards-fe` and `controls` |
| a TypeScript back end | nothing | **no** |
| `languages/python` | the rules, the Ruff and basedpyright bases, the checks | yes, but small and for one project |

I would name the front-end layer `react`: what it holds comes from React and its
tools. `.meta` uses that name too.

**One project with both sides** works when a layer adds files and never replaces
another layer's:

- Each layer owns differently named base files.
- The project owns the files that combine them: `.oxlintrc.json` with its
  `extends` list, `vitest.config.ts` with its projects, and each unit's
  `tsconfig.json`, which extends the browser's or the plain base.
- Both layers add entries to `package.json`. I tried this with two small layers:
  `bin/dev layers` accepted them, and `create` wrote one `package.json` with both
  layers' scripts and catalog. When both owned `tsconfig.base.json`, it refused.

The lab needs `languages/typescript`, `react` and `languages/python`, whose files
do not meet.

**What the libraries could share later:** the TypeScript base files, the rules
and the versions, then `react`'s. A `library` layer would hold the rest: license,
`tsdown`, `exports`, `tsconfig.src.json`. Their six root files that both types
own today (`.meta/templates/universal/sync.json`) would become the project's
own, so a sync would no longer keep them. To keep them owned, the format needs
the exclusion of `library-layers-fit.md`, section 1. Nothing else here needs it.

**The changes that this needs:**

| Change | Smallest form | Needed for |
| --- | --- | --- |
| The marker's layout | the list of layers on one line | the first step |
| Install outside `tools/` | `create`, `add` and `sync` run `bun install` in each folder whose `package.json` a layer merges into. Without it, a changed catalog entry stops the lab: `bun install --frozen-lockfile` fails, as tried. | the TypeScript layer |
| `update-deps` | read the pins of every layer's `package.json`, also from `catalog` | the TypeScript layer |
| The catalog's place | none in the format. The lab moves `workspaces.catalog` to a top-level `catalog`, which Bun documents. Its lockfile stayed valid. `typescript-facts.ts` must read the new place. | the TypeScript layer |
| Checks for each unit | none in the format. The layer's step runs `tsc --build` on a root `tsconfig.json` that the project owns. | the TypeScript layer |
| `.gitignore` for `node_modules/` and `.links/` | a text part, as in Rust's layer | the TypeScript layer |

The lab's `verify` must also run `tools/checks.json`, as parts of its own side by
side. Run in order after its own checks, they would repeat Oxlint, Oxfmt and
`tsc`.

## The order

1. Fix the marker, and add `base` to the lab.
2. Settle decisions 1 to 3 below, and change the shared rules to match.
3. Build `languages/typescript` with the install and `update-deps`. The lab takes
   it, one group of lint rules at a time.
4. Build `react` from `.meta`'s template and the lab's root files.
5. Build the shared check of uses.
6. Build `languages/python`.
7. Decide again whether the library layers move.

## Decisions for the user

Ordered by what blocks the most.

1. **Which layers.** (a) TypeScript, and React on top. (b) Also a back-end layer.
   (c) One TypeScript layer with everything. Recommended: (a). A back-end layer
   would be empty, and (c) gives React's packages to projects without a page.
   This replaces the note in backlog item 9 that front-end and back-end layers
   each name their runner.
2. **Where tests go.** (a) The lab moves its tests and stories to test folders,
   as the shared rule says. (b) The shared rule allows both. (c) The shared rule
   changes to tests beside the source, and the libraries move theirs.
   Recommended: (a). The layer's Vitest and TypeScript files then have fixed
   patterns, and the types of tests stay out of the source. It moves 248 files
   once.
3. **How strict the lab's TypeScript becomes.** (a) All shared lint rules, in
   steps, with two changes to the rules: `x` and `y` are allowed as coordinates,
   and JSDoc is required only for packages used outside their repository.
   (b) The same without the two changes. (c) The lab keeps its short list.
   Recommended: (a). It finds 65 import cycles and 97 unclear conditions, and the
   two changes remove findings that improve nothing.
4. **Line width.** (a) 100 everywhere. (b) Each project sets its own.
   Recommended: (a), so that one layer owns the file. It reformats 622 files
   once, best while no other branch is open.
5. **The check of uses.** (a) A shared core in `tooling`, with a reader for each
   language. (b) One in each language layer. (c) Leave the four as they are.
   Recommended: (a). Four projects wrote the same comparison. The README says to
   wait for a second Rust project, which this would change.
6. **Python's layer.** (a) A small one, after the TypeScript layers. (b) None
   until a second Python project exists. Recommended: (a), because its rules are
   ready and Rust's layer also began with one project. (b) loses little.
7. **Where the lab's architecture and backlog go.** (a) To the template's
   places. (b) They stay, and the lab's rules say so. Recommended: (a). It can
   wait: the first step works with both.

## Not verified

- The lab's full `verify` did not run after the update, nor did any Python
  check. The checks of section 2 ran one by one.
- The TypeScript and React layers were tried only as small stand-ins, without
  `vitest`, Storybook or an install by the template.
- The lint counts come from `react`'s rules with adapted patterns. A real layer's
  patterns may give other numbers.
- `update-deps` with a catalog, and Ruff and basedpyright with an owned base
  file, come from reading the code and the documentation.
- The comparison of the rules is my reading, not a mechanical check.
- I looked for other TypeScript servers and Python projects only by their
  manifests under `~/projects/personal`.
