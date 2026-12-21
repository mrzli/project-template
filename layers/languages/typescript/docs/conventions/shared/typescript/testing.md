The template in mrzli/project-template owns this file, and its sync copies it here. Edit it there, in `layers/languages/typescript/docs/conventions/shared/typescript/`, not in this project.

# TypeScript testing

These rules add to the general testing rules in
`docs/conventions/shared/base/testing.md` at the project's root, and do not
repeat them.

## Where tests go

- The project's test runner runs the tests, through the package's `test`
  script. The project's own rules name the runner, where tests import
  `describe`, `it` and `expect` from, which test folders it uses, and which
  files hold type tests.
- A source file's runtime behavior is tested in one test file, named after
  it, at the same path under the test folder as the source file under
  `src/`: `src/parse-float.ts` is tested in `parse-float.test.ts`, and
  `src/parsing/scan.ts` in `parsing/scan.test.ts`, both in the test folder.
- A package with more than one kind of test puts each kind in its own folder
  under `test/`, such as `test/unit/` and `test/integration/`, with the same
  paths as under `src/` below it. The `test` script runs the unit tests. A
  kind that runs separately gets one script, `test:<kind>`, named after its
  folder. There are no scripts for combinations of kinds.
- A type's behavior, such as the type that a function narrows to or a type
  helper's result, is tested with `expectTypeOf`, imported from the
  project's runner. It does nothing at runtime. The type check checks it,
  so the package's TypeScript configuration includes the test folders.
- A file of types has a test file only for type behavior, such as the result
  of a type helper.

## How tests are written

- Name the outer `describe` after the source file under test, without
  `.ts`, such as `describe('parse-float')` for `src/parse-float.ts`. Nest one
  `describe('functionName()')` per function under test. Name each case
  `it('<what it does>')` in plain words.
- For a type under test, such as a type helper, nest `describe('TypeName')`,
  without parentheses, in place of `describe('functionName()')`, and name the
  resulting type before checking it: `type Actual = SetPropertyTypes<...>;`
  and then `expectTypeOf<Actual>()...`.
- A table's case type is `Example` and its list is `EXAMPLES`, a readonly
  list declared in the test file, with `description`, `input` and `expected`
  fields. A table of throwing cases is `InvalidExample` and
  `INVALID_EXAMPLES`. A table shared by several `describe` blocks takes a
  prefix that says what it holds, such as `DefinedValueExample` and
  `DEFINED_VALUE_EXAMPLES`.
- Use the `description` field as the `it` title. Do not build titles with
  `JSON.stringify`, which breaks on `Infinity`, `-0` and `NaN`.
- Group a function's tests in `describe('valid')` and `describe('throws')`.
  A function that returns `undefined` for invalid input groups its tests as
  `valid` and `invalid`.
- Write the action as `const actual = fn(...)` and then check `actual`. For
  an error, write `const call = () => { fn(...); };` and then compare the
  exact message with `expect(call).toThrow(new Error(message))`. Oxlint's
  `unicorn/consistent-function-scoping` is off in `test/`, because such a
  lambda stays local even when it captures nothing.

In the example, `<runner>` stands for the module that the project's runner
exports `describe`, `it` and `expect` from, and the relative path to `src/`
depends on the test folder.

```ts
import { describe, expect, it } from '<runner>';

import { parseFloatOrThrow } from '../src/parse-float';

describe('parse-float', () => {
  describe('parseFloatOrThrow()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly input: string;
        readonly expected: number;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'a decimal', input: '1.5', expected: 1.5 },
        { description: 'a negative integer', input: '-5', expected: -5 },
      ];
      for (const { description, input, expected } of EXAMPLES) {
        it(description, () => {
          const actual = parseFloatOrThrow(input);
          expect(actual).toBe(expected);
        });
      }
    });
    describe('throws', () => {
      it('rejects text', () => {
        const call = () => {
          parseFloatOrThrow('abc');
        };
        const message = `'input' must be a decimal number, got "abc"`;
        expect(call).toThrow(new Error(message));
      });
    });
  });
});
```
