The template in mrzli/project-template owns this file. Edit it there, in `layers/languages/typescript/docs/conventions/shared/typescript/`, not in this copy, which a sync overwrites.

# TypeScript documentation

These rules add to the general documentation rules in
`docs/conventions/shared/base/documentation.md` at the project's root, and do
not repeat them.

## JSDoc

In a package that other repositories use, such as a published library, every
export of the public interface, meaning what those repositories can import,
has a full JSDoc comment, so that editors show it on hover.

A package used only inside its own repository, such as an application, a
monorepo's shared package or a project's own tooling, does not need full JSDoc
comments. A comment there says what the code cannot, as the general code
style's comments rule says, and has only the tags that add to it.

A full JSDoc comment says:

- what the export does,
- each of its type parameters, with `@template`, when it is generic,
- its parameters, with `@param`,
- what it returns, with `@returns`,
- what it throws and when, with `@throws`,
- a short example, with `@example`.

Leave out a part that does not apply, such as `@throws` for a function that
never throws.

The tags come in the order of that list. One blank line separates the
description from the first tag, and one blank line comes before each
`@example`. A tag names what it describes and then describes it, without a
hyphen between, as in `@template TValue The type of the value.` and
`@param value The value to check.` Only `@throws` gives a type, in braces, as
in `@throws {Error} When …`, because TypeScript does not state what a
function throws. TypeScript states the other types, so the other tags have
none.

```ts
/**
 * Checks that a value is not `undefined`, and narrows its type to exclude
 * `undefined`.
 *
 * @template TValue The type of the value.
 * @param value The value to check.
 * @param name A short description of the value, used in the error message.
 * @returns The value, with its type narrowed to exclude `undefined`.
 * @throws {Error} When `value` is `undefined`.
 *
 * @example
 * const row = ensureNotUndefined(rows.get(id), 'deck row');
 */
```

Oxlint's `jsdoc` rules check the tags that a comment has: that each tag name
is valid and not one that TypeScript makes redundant, that `@param`,
`@returns` and `@throws` have a description and `@throws` a type, that no
block is empty and that no tag gives a default value. Four rules check for
missing tags. Two are on in every package, through Oxlint's `correctness`
category:

- `jsdoc/require-property`: `@property` in a `@typedef` or `@namespace` of an
  object type.
- `jsdoc/require-yields`: `@yields` when a generator yields a value.

A package that other repositories use also turns on the other two:

- `jsdoc/require-param`: `@param` for each parameter.
- `jsdoc/require-returns`: `@returns` when the function returns a value.

All these rules check only comments that exist. These are review checks: that
a public export has a comment, its `@template` and `@example` tags, the
layout, and that only `@throws` gives a type.
