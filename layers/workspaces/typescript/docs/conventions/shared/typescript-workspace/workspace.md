The template in mrzli/project-template owns this file. Edit it there, in `layers/workspaces/typescript/docs/conventions/shared/typescript-workspace/`, not in this copy, which a sync overwrites.

# TypeScript workspace

These rules apply to the TypeScript packages of the project's Bun workspace,
which the `workspaces` list in the root `package.json` finds. They add to the
TypeScript rules in `docs/conventions/shared/typescript/`. `tools/` is no
package of the workspace, and has its own rules in `tools/AGENTS.md`.

## A package

```text
libs/greeting/
  package.json
  src/tsconfig.json
  src/index.ts
  src/greeting.ts
  test/unit/tsconfig.json
  test/unit/greeting.test.ts
```

- Each folder of code, such as `src/` and `test/unit/`, has its own
  `tsconfig.json`, which extends the root's `tsconfig.base.json`, or a root file
  that extends it. So the source does not see the tests' types. A folder whose
  code uses the types of Node or Bun names them in its own file, such as
  `"types": ["bun"]`, unless the root file it extends already does, and its
  package lists the package that has them. A folder whose code uses the global
  `Temporal` also sets `"lib": ["es2025", "esnext.temporal"]`, which replaces
  the base file's list, unless the root file it extends already does.
- The type check finds every `tsconfig.json` by itself, and fails for a
  TypeScript file that its nearest one does not read, the one in its own folder
  or in the closest folder above it. A source file that only the tests'
  configuration reads fails too, since it would see the tests' types.
- A package lists every package that it imports in its own `package.json`.
  `node_modules` is isolated, so it finds no other, except those that the root
  lists, such as `vitest`. No check finds a missing entry for one of those.

## Names and groups in `libs/`

The name of a package in `libs/`, without its scope, is its whole path below
`libs/`, joined with hyphens, without exceptions: `libs/greeting/` is
`@name/greeting`, `libs/game/rules/` is `@name/game-rules`, and
`libs/support/saves/core/` is `@name/support-saves-core`. `bin/dev verify`
checks the names.

The folders in `libs/` may be groups, one for each role of the packages, such as
`libs/game/` for the packages of a game, and groups may nest. The `libs/*/*`
entry of the `workspaces` list finds the packages one group deep. A deeper
package needs an entry of its own, such as `libs/*/*/*`.

A project with few packages needs no groups, and its packages sit directly in
`libs/`, such as `libs/greeting/`.

## Dependencies

- A package that several packages use has its version in the `catalog` of the
  root `package.json`, and each names it as `"catalog:"`.
- A package of the workspace is `"workspace:*"`.
- A `@mrzli-jslib/<name>` library is
  `"link:.links/mrzli-jslib/<name>"` in the package that uses it.
- After a change to a `package.json`, run
  `bun tools/src/typescript/main.ts install`, and commit `bun.lock` with it. It
  links the libraries, which `bun install` alone does not, and then installs.

## Tests

- Vitest runs the tests, and they import `describe`, `it`, `expect` and
  `expectTypeOf` from `vitest`, so the package has `"vitest": "catalog:"` in
  its `devDependencies`.
- Unit tests go in `test/unit/`, and run in Node.
- Each kind of test is a Vitest project of its own, in a root file named
  `vitest.<kind>.config.ts`, which the root `vitest.config.ts` finds. Run one
  kind with `node_modules/.bin/vitest run --project <kind>`.
- The packages have no scripts for their checks or tests. `bin/dev verify` runs
  them for the whole workspace.

## Exceptions to the lint rules

The root `.oxlintrc.json` holds the project's exceptions, as entries in
`overrides`. An `.oxlintrc.json` in a package has no effect.

- An exception for one package is an entry with its path, such as
  `{ "files": ["apps/web/**"], "rules": { "func-style": "off" } }`.
- A project that takes the rules in steps lists the ones it has not taken in an
  entry for `**`, which is the last one. Taking a rule removes its line.
- Turning a rule off in the top-level `rules` does not work for a rule that the
  base file sets for some paths only.
