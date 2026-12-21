# Do the library layers fit this template?

An investigation for backlog item 9, "One template system for projects and
libraries". It compares this repository at `052ecdf` with
`mrzli-jslib/.meta` at `7da3ab1` and the six libraries' checkouts, all clean
on `master`. `.meta` paths start with `.meta/`. Paths without it are here.

The first step was done on 2026-12-21, after this investigation, and its
decisions 1 to 3 are settled as recommended. The text below describes the state
before it.

## Conclusion

It fits with changes: the files well, the commands badly.

- **Rules:** they fit now. Every difference from `.meta`'s copy came from the
  split made here.
- **Files:** 12 of the 13 files that a `universal` library's template owns
  outside `package.json` and the shared rules have a kind here, `.gitignore`
  as a merged block. `AGENTS.md` has none. The two library types cannot both
  be layers, because they own the same paths.
- **Commands:** `create`, `sync` and `update-deps` install, verify and update
  only what the `tooling` layer brings. For a library, `sync` would commit
  without an install or a check.

The recommended first step is to share the rules only, and to stop there until
`languages/typescript` gets a root `package.json`. That layer then needs most
of what the libraries need: pins, an install and a check outside `tools/`.
Building it for the libraries alone would replace working, tested code in
`.meta` with new code here, and `.meta` would still wrap it.

## 1. The files

The kinds are those of `sync.json`: owned, starting, merged JSON and merged
text.

| `.meta/templates/` file | Kind here | Clash or misfit |
| --- | --- | --- |
| `base/AGENTS.md` | none | owned there, starting in `base` here |
| `base/.gitignore` | merged text | must become `gitignore.lines`; two of its five lines are in `base`'s block; libraries also start to ignore `.env` files |
| `base/.scratch/backlog.md` | starting | clashes with `base`, whose file serves; drop it |
| `base/docs/conventions/shared/` | owned folder | contains `base`'s, `typescript`'s and `rust`'s folders; becomes `shared/library/` |
| `base/docs/conventions/library.md`, `base/src/index.ts`, `base/test/unit/index.test.ts` | starting | `add` would bring the placeholder test back into all six libraries |
| `base/LICENSE`, `bunfig.toml`, `tsconfig.base.json`, `tsdown.config.ts`, `.oxlintrc.base.json` | owned | none; ten lint messages name `docs/conventions/shared/code-style.md` |
| `base/package.json` | starting and merged JSON | `homepage`, `bugs` and `repository` hold `{{name}}`, which a merged part may not |
| `universal/` and `react/`: `.oxfmtrc.json`, `.oxlintrc.json`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.src.json`, `vitest.config.ts` | owned | both types own each, with different content |
| `universal/` and `react/`: `package.json` | merged JSON | both own `files`, `type`, `sideEffects`, `exports`, 13 scripts and 8 dev dependencies; only one layer may start the file |
| `universal/README.md`, `react/README.md` | starting | clash with `base` and with each other; `{{title}}` is unknown here |
| `react/`: `.storybook/`, `components.json`, `test/component/setup.ts`, `test/component/missing-source.*`, its other four `tsconfig.*.json` | owned | none |
| `react/docs/conventions/react/` | owned folder | none; two references to the shared rules change |
| `react/src/theme.css`, its placeholder story and component test | starting | `add` would bring the two placeholders back into `controls` |

`base` also starts `docs/architecture.md`, which no library has.

The smallest change to the format for each misfit:

| Misfit | Smallest change | Gain for other projects |
| --- | --- | --- |
| Two types own one path | A layer lists the layers it excludes. The overlap checks skip such pairs, `create` and `add` refuse them together, and `verify-layers`, which makes one project of every layer, makes one per alternative. | Only when there are other alternatives, such as a browser and a server app. |
| `AGENTS.md` | Merge a block into it. The text merge writes the comment as a prefix only (`tools/src/merge.ts`, `textBlock`), so Markdown needs a closing `-->`. | Yes, now: rules in `layers/base/AGENTS.md` do not reach existing projects, and backlog item 4 copies one by hand. |
| `{{name}}` in merged JSON | Fill `{{name}}` and `{{owner}}` from the project's path in a sync too. For a library the owner folder is `mrzli-jslib`, so `{{owner}}/{{name}}` is right. Or only start the three fields, which change only in a rename. | Small. |
| A description in `package.json` | Escape values in a `.json` starting file, as `valuesFor` does for `.toml`. | Yes, for any JSON starting file. |
| The marker's layout | Write `.project-template.json` as Oxfmt formats it. As written, a root `oxfmt --check`, part of each library's `verify`, fails. | Yes, for any project that runs Oxfmt from its root. |
| Placeholder files in `add` | Mark starting files that only a new project gets. | Small; `add` special-cases Rust's starting program already. |
| README sections and `{{title}}` | None: use `base`'s README, or start the library's sections by hand. | None. |

## 2. The rules

**History.** `.meta`'s three files at `7da3ab1` equal, byte for byte, the copy
that this repository took at `6af6303`, just before the split (`a818023`).
`.meta` last changed them in `1c06e4e`, before that copy. So no rule exists
only in `.meta` because someone changed it there afterward. The six libraries'
copies equal `.meta`'s.

**Same meaning.** Unit design, immutability, separate types per role, defaults,
closed sets and discriminated unions, naming, folders and imports, control
flow, comments, dependencies, what docs say, the JSDoc layout, and the table
and naming form of tests.

**Conflicts,** all in `languages/typescript`'s `testing.md`:

| Topic | Here | Libraries |
| --- | --- | --- |
| Runner | Bun's, importing from `bun:test` | Vitest |
| Unit tests | `test/`, or `test/unit/` with several kinds | always `test/unit/` |
| Type tests | `expectTypeOf` from `bun:test`, in the test file | Vitest's, in a `.test-d.ts` file |

The runner rule does not fit every TypeScript project here either:
`trading-lab`, `flashcards-be` and `flashcards-fe` depend on Vitest.

**Only for libraries.** `.scratch/notes/conventions-library-rules.md` lists
them. I found none missing from it. The largest are "Where the code runs",
"Benchmarks", and the runtime check of every argument. `react`'s three files
are all library-only.

**New for libraries.** `base` adds rules that `.meta` lacks: decisions in pure
functions, checking outside input where it enters, stored data with its own
types, and `docs/architecture.md` as the place for a project's parts.

**What breaks when the paths change:**

- The ten messages in `.oxlintrc.base.json`, `AGENTS.md`'s list, and in
  `controls` `docs/conventions/library.md` line 214. They only mislead; no
  check fails.
- `react/testing.md` lines 3 and 11, the second a link to
  `code-style.md#where-the-code-runs`, and `.meta/docs/libraries.md` lines 6
  and 18.
- `.meta/tools/src/places.ts` lists the conventions folders, and
  `.meta/tools/test/checks.test.ts` compares them with the manifests, so
  `.meta`'s `verify` fails until both change.
- `.meta` owns all of `docs/conventions/shared/`, so its `libs sync` deletes
  folders that another sync puts there. One system must write that folder.
- Oxfmt: the `base` and TypeScript rules pass with both library types'
  settings. This repository's `verify` runs Oxfmt only in `tools/`, so nothing
  here checks the `base` rules' format. `.meta`'s format check must cover
  them, or a badly formatted rule fails in every library.

## 3. The commands

| Topic | `.meta` | Here | Do libraries need the difference? |
| --- | --- | --- | --- |
| Where sync writes | the checkout, or with `--branch` a worktree that stays | a temporary worktree, removed after the commit; the branch stays | The checkout form, no. The worktree, yes: `libs integrate` refuses a branch that no worktree has checked out. |
| Install and check in a sync | `libs setup`, then `bun run verify` | only with `tooling` (`applySync` in `tools/src/run-sync.ts`) | Yes. Without it, a changed pin leaves the root `bun.lock` stale, and the commit is unchecked. |
| When verify fails | the commit stays on the branch | nothing is committed; the worktree stays | No. |
| Branch and message | given by the user | derived from the template commit | No. |
| `sync --check` | reads the checkout | reads the main branch's commit | No. |
| `create` | links, installs, verifies, commits; `--push` | without `tooling`, only writes and commits, with no `bun.lock` | Yes, except `--push`. |
| `update-deps`, template pins | each layer's `package.json` | only `tooling`'s, and Rust's version | Yes. |
| `update-deps`, own dependencies | moves each library's own | leaves them | Yes. Today only `controls` has any from the registry. It can stay in `.meta`. |
| `libs check` | dependency rules, peer ranges, template | template only | Yes. The first two stay in `.meta`. |
| Type | `template.json` | the marker's `layers` | No. The marker can say it, and `.meta` keeps its table of allowed types. |
| Order | `integrate`, `setup` and `build` go by dependency, `libs sync` does not | the order `arc` lists | Not in a sync: a library's checks read the main checkouts of those it links. |
| Names | kebab-case, `@mrzli-jslib/{{name}}` | also dots and underscores | `.meta` keeps its stricter check. |

`.links` needs no new code: `linkManifestLibraries` in the shared
`tools/src/bootstrap/` makes the links for both. `sync` calls it only for
`tools/`.

Giving libraries the `tooling` layer instead is a bad fit. It adds 70 files
and about 6,000 lines to each, with a second package to install. `cli` would
also link itself through `tools/.links/`, the loop that
`.meta/docs/libraries.md` ("Dependencies between libraries") warns about.

A library without a marker counts as having `tooling` (`UNNAMED_LAYERS` in
`tools/src/marker.ts`), so libraries must join with `add`, not `sync`.

## 4. The dependency circle

The circle exists today and only gets shorter. `.meta`'s tools link `cli`, and
`.meta` owns `cli`'s `exports`, `tsconfig` and scripts. After a move, this
repository's tools link `cli` and this repository owns those files.

- `bin/dev` reads `cli`'s source from its main checkout. A sync changes a
  worktree, so a bad template change reaches the tools only once it is merged.
  That makes the missing check in `sync` more serious: a broken `exports` in
  `cli`, merged unchecked, stops `bin/dev` here, in `.meta` and in every
  project with `tooling`, including the command that would repair it.
- On a new machine the start is blocked already, with or without a move. In
  fresh clones of `.meta`, `cli`, `assert` and `inspect`,
  `.meta/bin/dev libs setup --only cli` stops with "the library assert … is
  not set up … set it up with … libs setup --only assert", which stops the
  same way. The first libraries must be linked and installed by hand. This is
  worth its own fix in `.meta`.

## 5. What a full move removes and adds

Counts are lines. Those marked "about" are estimates.

| `.meta/tools` | Code | Tests |
| --- | --- | --- |
| `sync`, `manifest`, `merge`, `layers`, `create`, `update-deps` | 1,376 | 1,743 |
| Their runners in `libs.ts` and `libs.test.ts` | about 790 | about 1,150 |
| Of these, what stays: name and description checks, the type table, own dependencies, the fields that `rename` fills, and a wrapper for `create` | about 400 | about 500 |
| Removed | about 1,750 | about 2,400 |

`merge.ts` there and here hold the same JSON merge, the clearest duplicate.
The 51 template files (1,854 lines) move here, less the general and TypeScript
rules.

Added here: three layers, the format changes of section 1, a check and an
install that a layer declares, pins of several packages in `update-deps`, and
a sync that leaves a worktree or an `integrate` that makes one. My estimate is
500 to 800 lines of code and as many of tests.

The first step removes only the duplicate rules, about 370 of 569 lines.

## 6. The experiment

I copied `layers/` to a temporary folder, added the library layers there, and
ran this repository's `readTemplate`, `planProjectFiles` and `planOwnedCopies`
on them against the real libraries' tracked files.

- **As they are,** the layers are refused with 45 problems: the clashes of
  section 1, the containing rules folder, and the placeholder.
- **Adapted,** with one type at a time, `AGENTS.md`, the README and the backlog
  left to `base`, and the library rules in `shared/library/`, the layers are
  accepted.

| Compared with the libraries | Result |
| --- | --- |
| Owned configuration files | equal in all six: 11 of 11 in the five `universal` ones, 22 of 22 in `controls`, whose three `react` rules files are equal too |
| Merged `package.json` parts | no change in any |
| `.gitignore` | a block is added, which repeats the library's own five lines; those stay until removed by hand |
| Rules | nine new files; `sync` leaves the three old ones, which no layer owns any more |
| `AGENTS.md` | not compared: `base` only starts it, so its library text is no longer kept in step |
| A new `inspect`'s `package.json` | byte-equal once the three repository fields are owned with the name filled in; without them, Oxfmt rejects the key order |
| `.project-template.json` | rejected by `oxfmt --check` |

A copy of `inspect` with the new rules, `package.json`, `.gitignore` block and
a reformatted marker passes `bun run verify`.

## The first step

`.meta` takes the `base` and `languages/typescript` layers for itself. Its
`libs sync` copies those two rules folders from `.meta`'s own
`docs/conventions/shared/` into each library, beside `shared/library/` with
the library-only rules. The libraries' folder paths are then final, so a later
move changes only who writes them.

Two things are in the way:

- The next sync of `.meta` overwrites its own `tools/src/checks.ts` and
  `tools/test/checks.test.ts`, which hold other code: the `tooling` layer has
  owned both paths since `299c604`. `.meta` must rename them first. This is
  true without any of this work.
- `add` refuses the folder name `.meta` (`projectName` in
  `tools/src/project-target.ts`). That rule serves the package name of a new
  project, so `add` can allow a leading dot when it starts no such package.

## Decisions for the user

Ordered by what blocks the most.

1. **How far to go.** (a) Share the rules and stop until `languages/typescript`
   gets a root package. (b) Move everything now. (c) Keep both systems and
   never move the layers. Recommended: (a). It ends the double upkeep of the
   rules, and the later move then serves projects as well as libraries.
2. **The test runner in the shared TypeScript rules,** which blocks the first
   step. (a) Take the runner out of the shared rules, and let the `tooling`
   layer say Bun and the library rules say Vitest. (b) Keep Bun there, and let
   the library rules override it. Recommended: (a), since three projects use
   Vitest too.
3. **Whether libraries take `base`'s extra rules** (section 2). (a) All, with
   `docs/architecture.md` optional for a library. (b) The library rules
   override those that `.meta` lacks. Recommended: (a). They already hold for
   every other project.
4. **How agents' rules in `AGENTS.md` stay current,** which blocks only a full
   move. (a) A block that sync keeps, with the project's text around it.
   (b) An owned file that `AGENTS.md` points to. Recommended: (a), also
   without a move, since projects lack it today.
5. **Where a library is created after a full move.** (a) `libs create` stays
   and calls `create` here. (b) Only `create` here. Recommended: (a), because
   the name rules, links and order concern the family.

## Not verified

- No real `sync`, `add`, `create` or `update-deps` ran on `.meta` or a library.
  What they would do comes from the code and the planning functions.
- `controls` was compared but its `verify` did not run with the new files.
- The type exclusion, the `AGENTS.md` block and a layer's own check are not
  built, so their size is an estimate.
- The comparison of the rules is my reading, not a mechanical check.
- The link loop of `cli` with the `tooling` layer comes from `.meta`'s
  documentation; I did not reproduce it.
