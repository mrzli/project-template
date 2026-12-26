// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { findImports } from '../../src/imports/find-imports';

describe('find-imports', () => {
  describe('findImports()', () => {
    describe('valid', () => {
      it('finds every kind of import with its line', () => {
        const text = [
          "import { a } from './a';",
          "import type { B } from './b';",
          "import './c';",
          "export { d } from './d';",
          "export type { E } from './e';",
          "export * from './f';",
          "const g = await import('./g');",
          'const h = await import(`./h`);',
          "let i: import('./i').I;",
          "import {\n  j,\n} from 'j';",
        ].join('\n');

        const actual = findImports('src/a.ts', text);

        expect(actual).toEqual({
          kind: 'imports',
          imports: [
            { specifier: './a', line: 1 },
            { specifier: './b', line: 2 },
            { specifier: './c', line: 3 },
            { specifier: './d', line: 4 },
            { specifier: './e', line: 5 },
            { specifier: './f', line: 6 },
            { specifier: './g', line: 7 },
            { specifier: './h', line: 8 },
            { specifier: './i', line: 9 },
            { specifier: 'j', line: 12 },
          ],
        });
      });

      it('leaves out a computed path, and exports of the file itself', () => {
        const text = [
          "const name = 'a';",
          'await import(name);',
          'await import(`./${name}`);',
          'export const b = 1;',
          'export { name };',
        ].join('\n');

        const actual = findImports('src/a.ts', text);

        expect(actual).toEqual({ kind: 'imports', imports: [] });
      });

      it('counts lines after characters outside ASCII', () => {
        const text = "// čćž 🤨\nimport './a';";

        const actual = findImports('src/a.ts', text);

        expect(actual).toEqual({ kind: 'imports', imports: [{ specifier: './a', line: 2 }] });
      });

      it('parses JSX in a .tsx file', () => {
        const text = "import './a';\nexport const b = <div />;";

        const actual = findImports('src/b.tsx', text);

        expect(actual).toEqual({ kind: 'imports', imports: [{ specifier: './a', line: 1 }] });
      });
    });

    describe('invalid', () => {
      it('gives the line of a file that cannot be parsed', () => {
        const actual = findImports('src/a.ts', "import './a';\nconst = ;");

        expect(actual).toMatchObject({ kind: 'problem', line: 2 });
      });
    });
  });
});
