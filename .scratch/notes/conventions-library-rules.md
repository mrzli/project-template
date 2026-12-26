# Conventions rules only for libraries

The template's conventions split `.meta`'s three shared conventions files
(`templates/base/docs/conventions/shared/` in the mrzli-jslib meta
repository) into the `base` and `languages/typescript` layers. The rules
below apply only to the `@mrzli-jslib/*` libraries. They stay in `.meta`,
whose libraries then take `base`, `languages/typescript` and `.meta`'s own
layer. Each rule names the source file and section it came from. `.meta`
keeps them when it adopts the template; this note is the list for that
work.

## From `code-style.md`

- Introduction: the rules apply to the TypeScript code of every
  `@mrzli-jslib/*` library, and a library's `docs/conventions/library.md` may
  set a different rule for a clear reason and states it there. The template
  keeps the general form: a project's own conventions in `docs/conventions/`.
- Design: an exported function checks each argument at runtime, also what
  its type already says, because callers may pass untyped data. It skips a
  check only when the check is unreasonably costly or complex, and its
  documentation then says what is not checked and why. The template keeps
  the message format `'<parameter>' must be <requirement>, got <value>` in
  `typescript/code-style.md`.
- Design: the runtime check also covers a constraint that the type
  expresses, for untyped callers.
- Types: the compiler's `isolatedDeclarations` requires explicit types on
  what a module of the source exports. The template's TypeScript rules keep
  explicit types at a module's edges as a rule, without naming this option,
  which only a package that emits declarations sets.
- Where the code runs: the whole section, about `universal` and `react`
  libraries: `tsconfig.src.json`, `tsconfig.node.json`,
  `tsconfig.component.json`, `tsconfig.stories.json`, `tsconfig.base.json`,
  `tsconfig.react.base.json`, `tsconfig.browser.base.json`, which files each
  checks, `"types": []`, the `composite` source and `noEmit` parts, the
  references to configurations that are not `composite`, and `typecheck` as
  `tsc --build --force` with its output in `.scratch/temp/tsc/`. The template
  keeps the principle, that each part is checked with the types of the place
  where it runs, in `typescript/code-style.md`.
- Names, files and order: the exports of `src/index.ts` are the library's
  public interface, and changing or removing one is the owner's decision. A
  new export needs no approval first when it adds correctness, strictness or
  clarity over the platform, or removes code that callers would otherwise
  repeat, and the owner reviews it afterward. The template keeps the general
  form: changes to a project's external interface are the owner's decision.
- Folders and imports: `src/index.ts` names exactly the library's public
  API, and the review check that it does.
- Folders and imports: Oxlint enforces the import paths with
  `no-restricted-imports` and `export *` with `oxc/no-barrel-file`. The
  template's TypeScript rules mention both as optional.
  `.oxlintrc.base.json` sets only the second, for `src/`. The `tooling` layer's
  check of imports replaces the first in projects that have it.

## From `testing.md`

- Where tests go: Vitest runs the tests, through the library's `test`
  script. The template's TypeScript rules name no runner.
- Where tests go: tests that run in Node are checked with Node's types and
  may use Node's API, such as `node:vm`, which the source may not, with the
  link to "Where the code runs".
- Where tests go: unit tests are in `test/unit/` and benchmarks in
  `test/bench/`. Benchmarks need no Vitest project, and a library gets a
  Vitest project for another kind only when that kind must run separately.
  The template's TypeScript rules keep folders per kind for a package with
  more than one kind.
- Where tests go: type behavior is tested with Vitest's `expectTypeOf` in
  exactly one `.test-d.ts` file at the same place as the test file, and every
  library runs Vitest's typecheck mode from `vitest.config.ts`. A `.test-d.ts`
  file that tests functions keeps `describe('fn()')`. The template's
  TypeScript rules name no runner and leave the file to the project.
- Scripts: `test` runs the unit tests and is the only kind that `verify`
  runs. The template keeps this in general form.
- Benchmarks: the whole section, with Vitest's benchmark mode, the `bench`
  fixture and `bench.compare()`, `*.bench.ts` files in `test/bench/`, the
  `test:bench` script with `--reporter=default`, a benchmark for every
  exported function in `describe('functionName()')`, a plain built-in as a
  comparison, inputs from a non-constant source, imported functions assigned
  to local constants, `time` and `warmupTime` from one shared constant, and
  reading the results, with a difference under about 10% as noise. The
  template keeps that benchmarks run on demand, with no thresholds, outside
  `verify`.
- What a test covers: every exported function and type gets tests, through
  the library's exports. The template keeps it as every part of a unit's
  interface.

## From `documentation.md`

- Where things go: the README's API with an example for each export, and its
  install section, for a library's users. A change to the exports of
  `src/index.ts` updates the doc of each changed export.
- Where things go: `AGENTS.md` points to `docs/conventions/shared/` for the
  rules that all `@mrzli-jslib/*` libraries share, to the folder of the
  library's type, such as `docs/conventions/react/`, and to
  `docs/conventions/library.md` for the library's own rules. The shared
  rules and the type's rules are copied from the meta repository and edited
  there. The template's layout puts the shared rules in one folder per layer
  under `docs/conventions/shared/`.
- JSDoc on exports: every public export, meaning everything that
  `src/index.ts` exports, has a JSDoc comment. The template's TypeScript
  rules require it only in packages that other repositories use.
