// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { type ImportTarget, resolveFolder, resolveImport } from '../../src/imports/resolve-import';

describe('resolve-import', () => {
  describe('resolveImport()', () => {
    interface Example {
      readonly description: string;
      readonly files: readonly string[];
      readonly path: string;
      readonly expected: ImportTarget | undefined;
    }
    function file(path: string): ImportTarget {
      return { file: path, isFolder: false };
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'the file itself',
        files: ['a/b.json'],
        path: 'a/b.json',
        expected: file('a/b.json'),
      },
      {
        description: 'a file without its extension',
        files: ['a/b.tsx'],
        path: 'a/b',
        expected: file('a/b.tsx'),
      },
      {
        description: 'a declaration file',
        files: ['a/b.d.ts'],
        path: 'a/b',
        expected: file('a/b.d.ts'),
      },
      {
        description: 'the source of a .js name',
        files: ['a/b.ts'],
        path: 'a/b.js',
        expected: file('a/b.ts'),
      },
      {
        description: 'the source of an .mjs name',
        files: ['a/b.mts'],
        path: 'a/b.mjs',
        expected: file('a/b.mts'),
      },
      {
        description: 'the index of a folder',
        files: ['a/b/index.ts'],
        path: 'a/b',
        expected: { file: 'a/b/index.ts', isFolder: true },
      },
      {
        description: 'a file rather than a folder of its name',
        files: ['a/b.ts', 'a/b/index.ts'],
        path: 'a/b',
        expected: file('a/b.ts'),
      },
      {
        description: 'nothing for a folder with no index',
        files: ['a/b/c.ts'],
        path: 'a/b',
        expected: undefined,
      },
      { description: 'nothing for a missing file', files: [], path: 'a/b', expected: undefined },
    ];
    for (const { description, files, path, expected } of EXAMPLES) {
      it(description, () => {
        const actual = resolveImport(path, new Set(files));

        expect(actual).toEqual(expected);
      });
    }
  });

  describe('resolveFolder()', () => {
    it('gives the index of a folder beside a file of its name', () => {
      const actual = resolveFolder('a/b', new Set(['a/b.ts', 'a/b/index.tsx']));

      expect(actual).toEqual({ file: 'a/b/index.tsx', isFolder: true });
    });

    it('gives nothing for a folder with no index', () => {
      const actual = resolveFolder('a/b', new Set(['a/b.ts', 'a/b/c.ts']));

      expect(actual).toBeUndefined();
    });
  });
});
