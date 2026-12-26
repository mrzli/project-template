// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { importProblem } from '../../src/imports/import-problem';

// A project with units scan/ and view/, the latter with a unit and a group
// inside it, a group tools/ of folders and files that are no code, a folder
// parts/ with code of its own and no index, an app with two pages, and a unit
// twin/ beside a file of its name.
const files: ReadonlySet<string> = new Set([
  'src/main.ts',
  'src/values.ts',
  'src/scan/index.ts',
  'src/scan/scan.ts',
  'src/scan/data.json',
  'src/scan/parts/read.ts',
  'src/view/index.tsx',
  'src/view/view.tsx',
  'src/view/menu/index.ts',
  'src/view/menu/item.ts',
  'src/view/icons/add.ts',
  'src/tools/style.css',
  'src/tools/notes.md',
  'src/tools/clamp/index.ts',
  'src/tools/clamp/clamp.ts',
  'src/parts/loose.ts',
  'src/parts/style.css',
  'src/parts/round/index.ts',
  'src/pages/game/main.ts',
  'src/pages/game/tuning/index.ts',
  'src/pages/editor/main.ts',
  'src/shared/keys/index.ts',
  'src/twin.ts',
  'src/twin/index.ts',
  'src/twin/a.ts',
]);

describe('import-problem', () => {
  describe('importProblem()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly importer: string;
        readonly specifier: string;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'a package', importer: 'src/main.ts', specifier: 'scan/scan' },
        { description: 'a sibling', importer: 'src/main.ts', specifier: './values' },
        { description: 'a unit', importer: 'src/main.ts', specifier: './scan' },
        {
          description: 'a file beside a unit of its name',
          importer: 'src/main.ts',
          specifier: './twin',
        },
        {
          description: 'a unit through a group',
          importer: 'src/main.ts',
          specifier: './tools/clamp',
        },
        {
          description: 'a unit beside its own',
          importer: 'src/view/view.tsx',
          specifier: '../scan',
        },
        {
          description: 'a file of a folder above',
          importer: 'src/scan/parts/read.ts',
          specifier: '../scan',
        },
        {
          description: 'a file far above',
          importer: 'src/scan/parts/read.ts',
          specifier: '../../values',
        },
        {
          description: 'a unit inside the own unit',
          importer: 'src/view/view.tsx',
          specifier: './menu',
        },
        {
          description: 'a unit below the own folder of code',
          importer: 'src/parts/loose.ts',
          specifier: './round',
        },
        {
          description: 'a file that is no code in a group',
          importer: 'src/main.ts',
          specifier: './tools/notes.md',
        },
        {
          description: 'a file in a group with a query',
          importer: 'src/main.ts',
          specifier: './tools/style.css?raw',
        },
        {
          description: 'an index with its extension',
          importer: 'src/main.ts',
          specifier: './scan/index.ts',
        },
        {
          description: 'an index by its .js name',
          importer: 'src/main.ts',
          specifier: './scan/index.js',
        },
        {
          description: 'a missing file inside a unit',
          importer: 'src/main.ts',
          specifier: './scan/none',
        },
        { description: 'a missing folder', importer: 'src/main.ts', specifier: './none' },
        {
          description: 'a unit of shared/ from a page',
          importer: 'src/pages/editor/main.ts',
          specifier: '../../shared/keys',
        },
      ];
      for (const { description, importer, specifier } of EXAMPLES) {
        it(description, () => {
          const actual = importProblem(importer, specifier, files);

          expect(actual).toBeUndefined();
        });
      }
    });
    describe('invalid', () => {
      interface Example {
        readonly description: string;
        readonly importer: string;
        readonly specifier: string;
        readonly expected: string;
      }
      function own(specifier: string): string {
        return `'${specifier}' is the index of this folder or of one above it. Import the file that has what you need.`;
      }
      function inside(specifier: string, unit: string): string {
        return `'${specifier}' goes inside the unit ${unit}/. Import the folder, not what is inside it.`;
      }
      function code(specifier: string, folder: string): string {
        return `'${specifier}' goes into ${folder}/, which has code of its own and no index.ts. Give it an index.ts that exports what others use, or move what is shared out of it.`;
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'the own index as .',
          importer: 'src/scan/scan.ts',
          specifier: '.',
          expected: own('.'),
        },
        {
          description: 'the own index as ./index',
          importer: 'src/scan/scan.ts',
          specifier: './index',
          expected: own('./index'),
        },
        {
          description: 'the index of the folder above as ..',
          importer: 'src/scan/parts/read.ts',
          specifier: '..',
          expected: own('..'),
        },
        {
          description: 'the index of the folder above by its file name',
          importer: 'src/scan/parts/read.ts',
          specifier: '../index.ts',
          expected: own('../index.ts'),
        },
        {
          description: 'the own index by leaving the folder',
          importer: 'src/scan/scan.ts',
          specifier: '../scan',
          expected: own('../scan'),
        },
        {
          description: 'the own index as . beside a file of the folder name',
          importer: 'src/twin/a.ts',
          specifier: '.',
          expected: own('.'),
        },
        {
          description: 'the own index as ./ beside a file of the folder name',
          importer: 'src/twin/a.ts',
          specifier: './',
          expected: own('./'),
        },
        {
          description: 'a file inside a unit',
          importer: 'src/main.ts',
          specifier: './scan/scan',
          expected: inside('./scan/scan', 'src/scan'),
        },
        {
          description: 'a file in a subfolder of a unit',
          importer: 'src/main.ts',
          specifier: './scan/parts/read',
          expected: inside('./scan/parts/read', 'src/scan'),
        },
        {
          description: 'a unit inside another unit',
          importer: 'src/main.ts',
          specifier: './view/menu',
          expected: inside('./view/menu', 'src/view'),
        },
        {
          description: 'a file that is no code inside a unit',
          importer: 'src/main.ts',
          specifier: './scan/data.json',
          expected: inside('./scan/data.json', 'src/scan'),
        },
        {
          description: 'a file inside a unit beside the own one',
          importer: 'src/view/view.tsx',
          specifier: '../scan/scan',
          expected: inside('../scan/scan', 'src/scan'),
        },
        {
          description: 'an index without its extension',
          importer: 'src/main.ts',
          specifier: './scan/index',
          expected: `'./scan/index' names the index of the unit src/scan/. Import the folder.`,
        },
        {
          description: 'a code file of a folder with no index',
          importer: 'src/main.ts',
          specifier: './parts/loose',
          expected: code('./parts/loose', 'src/parts'),
        },
        {
          description: 'a unit below a folder with code and no index',
          importer: 'src/main.ts',
          specifier: './parts/round',
          expected: code('./parts/round', 'src/parts'),
        },
        {
          description: 'a file that is no code in a folder with code and no index',
          importer: 'src/main.ts',
          specifier: './parts/style.css',
          expected: code('./parts/style.css', 'src/parts'),
        },
        {
          description: 'code in a folder inside the own unit, from outside it',
          importer: 'src/view/view.tsx',
          specifier: './icons/add',
          expected: code('./icons/add', 'src/view/icons'),
        },
        {
          description: 'a unit below the folder of another page',
          importer: 'src/pages/editor/main.ts',
          specifier: '../game/tuning',
          expected: code('../game/tuning', 'src/pages/game'),
        },
        {
          description: 'a unit below the folder of a page, from shared/',
          importer: 'src/shared/keys/index.ts',
          specifier: '../../pages/game/tuning',
          expected: code('../../pages/game/tuning', 'src/pages/game'),
        },
      ];
      for (const { description, importer, specifier, expected } of EXAMPLES) {
        it(description, () => {
          const actual = importProblem(importer, specifier, files);

          expect(actual).toBe(expected);
        });
      }
    });
  });
});
