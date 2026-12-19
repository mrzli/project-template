import { describe, expect, it } from 'bun:test';

import { combineLayers } from '../src/layers';
import { checkoutFiles, readProjectText, readSetFiles } from '../src/project-source';
import { fileOf, layerOf, layersOf } from './layer-fixture';

const set = combineLayers(
  layersOf(
    layerOf(
      'tooling',
      {
        owned: { files: ['bin/dev'], folders: ['tools/src/bootstrap'] },
        merged: {
          json: [],
          text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
        },
      },
      { 'bin/dev': 'dev', 'tools/src/bootstrap/a.ts': 'a', 'gitignore.lines': '/x/\n' },
    ),
  ),
  ['tooling'],
);

// A checkout at /p with the files given, by path relative to it.
function checkout(files: Readonly<Record<string, string>>) {
  return checkoutFiles('/p', {
    listFiles: (folder) =>
      Promise.resolve(
        Object.keys(files)
          .map((path) => `/p/${path}`)
          .filter((path) => path.startsWith(`${folder}/`))
          .map((path) => path.slice(folder.length + 1)),
      ),
    readTemplateFile: (path) => {
      const text = files[path.slice('/p/'.length)];
      return Promise.resolve(text === undefined ? undefined : fileOf(text));
    },
  });
}

describe('project-source', () => {
  describe('readSetFiles()', () => {
    it('reads the owned, folder, merged and extra paths that the project has', async () => {
      const files = checkout({
        'bin/dev': 'mine',
        'tools/src/bootstrap/old.ts': 'old',
        '.gitignore': '/own/\n',
        'README.md': '# readme\n',
        'other.md': 'other',
      });
      const read = await readSetFiles(files, set, ['README.md', 'missing.md']);
      expect([...read.keys()].toSorted()).toEqual([
        '.gitignore',
        'README.md',
        'bin/dev',
        'tools/src/bootstrap/old.ts',
      ]);
    });
  });

  describe('readProjectText()', () => {
    it('reads a file as text, or undefined when it is missing', async () => {
      const files = checkout({ 'a.md': 'a' });
      expect(await readProjectText(files, 'a.md')).toBe('a');
      expect(await readProjectText(files, 'b.md')).toBeUndefined();
    });
  });
});
