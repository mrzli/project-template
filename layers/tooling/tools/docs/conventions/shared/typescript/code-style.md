The template in mrzli/project-template owns this file. Edit it there, in `layers/languages/typescript/docs/conventions/shared/typescript/`, not in this copy, which a sync overwrites.

# TypeScript code style

These rules apply to all TypeScript code, also a project's own tooling. They
add to the general code style in `docs/conventions/shared/base/code-style.md`
at the project's root, and do not repeat it. The compiler, Oxlint and oxfmt
enforce some of them, as each section says. The rest are review checks.

## Design

- A unit reads no effect directly, such as `Math.random`, `Temporal.Now`,
  `performance.now`, `crypto.randomUUID`, `crypto.getRandomValues`,
  `process.env`, `process.argv` or `process.cwd()`. Only the program's entry
  point reads them and passes the values down.
- A function returns `undefined` for invalid input only when its name ends in
  `OrUndefined`. A throwing function carries `OrThrow` only when it has such
  an `OrUndefined` twin, as `parseIntegerOrThrow` does. Other functions throw
  without a suffix.
- Invalid input throws an `Error` at once, with the message
  `'<parameter>' must be <requirement>, got <value>`.
- A function that checks a value returns it with a narrowed type, or narrows
  it with `asserts`, rather than returning a `boolean` the caller must act
  on.

Oxlint's `no-restricted-properties` reports reading an effect, listed in the
package's Oxlint configuration, outside the entry point. An effect read through
a global object, as in `globalThis.Temporal.Now`, is a review check.

## Data and state

- A function does not assign to its parameters or to their properties.
- A public function of a library may give a trailing parameter a default
  argument, documented as part of its contract, as
  `round(value, precision = 0)` does.
- Use `undefined` for a missing value, not `null`. A function may accept
  `null` where its callers' values hold it, such as a function that checks
  for `null`.
- Use `Temporal`, never `Date`. A count of milliseconds is fine as a plain
  `number`.
  - Code that runs in a browser, also a library that may run there, imports
    `Temporal` from `@js-temporal/polyfill` until `Temporal` is common in all
    browsers. That most browsers have it is not enough.
  - Code that only Node or Bun runs uses the global `Temporal`, whose types
    come from `esnext.temporal` in `lib`.
  - Where an interface only takes or gives a `Date`, such as one of Node,
    convert right there, and disable the Oxlint rule with a comment that
    gives the reason.

Oxlint enforces `null` with `unicorn/no-null` and the parameters with
`no-param-reassign`. It refuses `Date` as a value with `no-restricted-globals`,
also through a global object, as in `globalThis.Date`, and as a type with
`typescript/no-restricted-types`. The type `globalThis.Date` is a review check.

## Types

- Give explicit types at a module's edges: the parameters and return types of
  exported functions, and exported constants whose type the value does not
  make clear.
- Give every function in `src/` an explicit return type, also an internal
  one. A lambda whose type comes from where it is used, such as a callback or
  a property of a typed object, may leave it out.
- Use `readonly` fields, and readonly arrays and tuples (`readonly T[]`,
  `ReadonlyArray<T>`, `ReadonlyMap<K, V>`, `ReadonlySet<T>`, `Readonly<T>`),
  for data that the code only reads and at functions' edges. Use `as const`
  for fixed values. Use mutable types only where the code changes the data,
  such as a local builder.
- Use an interface for an object shape, and let it extend another interface
  when it builds on it. Use a type alias where an interface cannot express
  the type: a union, a tuple, and a mapped or conditional type. Prefer a type
  alias for a function type too, which an interface could express only as an
  object with a call signature.
- Use no enums. A closed set is a constant list of its values, named in plural
  `SCREAMING_SNAKE_CASE`, with its union type derived right below it:

  ```ts
  export const ROUNDING_MODES = ['floor', 'ceil', 'nearest'] as const;
  export type RoundingMode = (typeof ROUNDING_MODES)[number];
  ```

- A discriminated union has a base interface named `<UnionName>Base`, with a
  discriminating field, usually `kind` or `type`. The values of that field are
  a closed set as above, so the field's type is derived from a constant list,
  never written as a union of literals. Each member interface extends the
  base and is named `<UnionName><PascalCaseValue>`. The union's alias comes
  after the base and its members:

  ```ts
  export const SHAPE_KINDS = ['circle', 'square'] as const;
  export type ShapeKind = (typeof SHAPE_KINDS)[number];

  export interface ShapeBase {
    readonly kind: ShapeKind;
  }

  export interface ShapeCircle extends ShapeBase {
    readonly kind: 'circle';
    readonly radius: number;
  }

  export interface ShapeSquare extends ShapeBase {
    readonly kind: 'square';
    readonly side: number;
  }

  export type Shape = ShapeCircle | ShapeSquare;
  ```

- Import what is used only as a type with `import type`, or with `type` on
  the imported name, and export a type with `export type`.
- Each part of the code is type-checked with the types of the place where it
  runs, and no others. Code that runs in the browser does not use Node's or
  Bun's API, and code that runs on a server does not use the DOM's.

The compiler enforces two of these rules: `erasableSyntaxOnly` rejects enums,
and `verbatimModuleSyntax` requires `import type` and `export type` for a
type. Oxlint enforces interfaces over type aliases for object shapes with
`typescript/consistent-type-definitions`, the return types in `src/` with
`typescript/explicit-function-return-type`, and type-only exports, also
through `export *`, with `typescript/consistent-type-exports`.

## Names and files

- Name a type parameter `T` followed by what it holds, such as `TItem`. `T`
  alone is fine where that is clear. Type parameters that are only positions,
  such as the steps of a `compose`, are numbered: `T1`, `T2` and so on.
- Name files in kebab-case, such as `parse-float.ts`. Use named exports, not
  default exports.
- Separate functions with an empty line.

Oxlint enforces the file names with `unicorn/filename-case`, and named exports
with `import/no-default-export`.
oxfmt formats the code and orders the imports.

## Folders and imports

- A folder under `src/` with an `index.ts` or `index.tsx` is a unit, and that
  file is the unit's interface. It exports only what code outside the folder
  uses, so that the rest stays internal to the folder.
- A group is a folder with no code files of its own, only folders and files
  that are no code, such as JSON, CSS, Markdown or pictures. Imports pass
  through groups, at any depth, and no folder name is special.
- Code outside a unit imports the folder, which resolves to its index, such as
  `'../scan'`. It never imports anything inside it, such as `'../scan/scan'` or
  `'../scan/data.json'`. Code that Node runs as it is, which cannot import a
  folder, names the index with its extension, as in `'../scan/index.ts'`.
- Code outside a folder that has code files of its own and no index imports
  nothing from it, not even from a unit further below. Give it an `index.ts`
  that exports what others use, or move what is shared out of it.
- A file that is no code may be imported from a group, also with a query such
  as `?raw`.
- Code inside a folder, also in its subfolders, imports its siblings and the
  files of the folders above it directly, such as `'./values'` or
  `'../check'`. It never imports the `index.ts` of its own folder or of a
  folder above it, such as `'.'`, `'./index'` or `'..'`.
- Every `index.ts` names each export, with `export { … } from` for values and
  `export type { … } from` for types. It has no `export *`, so that an export
  that only the folder's own files use stays internal.
- Imports form no cycle. A cycle through an `index.ts` can break loading,
  when a module reads a constant of a module that has not run yet.
- A test, a story and a configuration file may import any file directly.
- Use relative imports without file extensions, in `src/` and in `test/`,
  except in code that Node runs as it is, for which the package turns
  `import/extensions` off.

Oxlint enforces the extensions with `import/extensions` and cycles with
`import/no-cycle`. The import paths between units and groups are enforced by
the check of imports of the `tooling` layer, which `bin/dev verify` runs on the
TypeScript files below `src/`, except those below `test/` and `stories/`. A
package without that layer may enforce the paths with Oxlint's
`no-restricted-imports`, whose pattern sees only the import's text, so it also
rejects a unit inside a group. A package may enforce the absence of `export *`
with `oxc/no-barrel-file`, whose message speaks of loading speed, while the
reason here is to keep internal exports internal. These parts are review
checks:

- The import paths, in a package that has neither check.
- The absence of `export *`, in `test/` always, and elsewhere unless the
  package's Oxlint configuration enforces it.
- That a folder's `index.ts` exports only what code outside the folder uses.
- That an `index.ts` exports types with `export type { … } from`, not with an
  inline `type`.
- A path that leaves a folder and comes back into it, such as
  `'../scan/values'` inside `scan/`. The check of imports reports it only when
  it ends at the index of the folder.
- A cycle through imports of types only, which Oxlint's cycle check skips
  because the compiler removes such imports.

## Control flow and functions

- A condition is a `boolean`. Compare explicitly, as in `name !== ''`,
  `items.length > 0`, `value !== undefined` or `flag === true` for an
  optional `boolean`, never as in `if (name)`, `if (items.length)` or
  `.filter(Boolean)`.
- Use braces for every branch and loop, and a block for every `switch` case.
- A `switch` over a union handles every member, as with
  `default: return ensureNever(value)` after the cases. A `switch` over
  another type, such as a `string`, has a `default` case.
- In `src/`, write a named function as a `function` declaration. Use an arrow
  function only for a lambda, such as a callback.
- Give a lambda that returns `void` or `Promise<void>` a block body. Do the
  same where a return value is ignored on purpose.

Oxlint enforces the conditions with `typescript/strict-boolean-expressions`,
which allows only `boolean` values, though not `.filter(Boolean)`, which is a
review check. It enforces the braces with `curly` and
`unicorn/switch-case-braces`, the `switch` with
`typescript/switch-exhaustiveness-check`, and the declarations with
`func-style`.

## Comments

A JSDoc comment follows [the documentation rules](documentation.md#jsdoc).
