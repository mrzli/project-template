// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { type FolderKind, folderKind } from '../../src/imports/folder-kind';

describe('folder-kind', () => {
  describe('folderKind()', () => {
    interface Example {
      readonly description: string;
      readonly files: readonly string[];
      readonly expected: FolderKind | undefined;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'a folder with an index.ts', files: ['a/b/index.ts'], expected: 'unit' },
      { description: 'a folder with an index.tsx', files: ['a/b/index.tsx'], expected: 'unit' },
      { description: 'a folder of folders', files: ['a/b/c/d.ts'], expected: 'group' },
      { description: 'an index in a subfolder', files: ['a/b/c/index.ts'], expected: 'group' },
      { description: 'a file that is no code', files: ['a/b/c.json'], expected: 'group' },
      { description: 'code in a folder above', files: ['a/index.ts'], expected: 'group' },
      { description: 'code and no index', files: ['a/b/c.ts'], expected: undefined },
      { description: 'an index.js', files: ['a/b/index.js'], expected: undefined },
    ];
    for (const { description, files, expected } of EXAMPLES) {
      it(description, () => {
        const actual = folderKind('a/b', new Set(files));

        expect(actual).toBe(expected);
      });
    }
  });
});
