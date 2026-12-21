The template in mrzli/project-template owns this file. Edit it there, in `layers/languages/typescript/docs/conventions/shared/typescript/`, not in this copy, which a sync overwrites.

# TypeScript documentation

These rules add to the general documentation rules in
`docs/conventions/shared/base/documentation.md` at the project's root, and do
not repeat them.

## JSDoc

Every export of a package's public interface, meaning what other packages
import from it, has a JSDoc comment, so that editors show it on hover. A
package that no other package imports, such as a project's own tooling, needs
none. Every JSDoc comment says:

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
is valid and not one that TypeScript makes redundant, that `@param` names and
describes each parameter, that `@returns` describes the value of a function
that returns one, that `@throws` has a type and a description, that no block
is empty and that no tag gives a default value. They check only comments
that exist. These are review checks: that a public export has a comment,
its `@template` and `@example` tags, the layout, and that only `@throws`
gives a type.
