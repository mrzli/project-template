import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';

import { Glob } from 'bun';

import { findFillMarks } from '../src/fill-marks';
import { ADD_DESCRIPTION } from '../src/run-add';

// The template's own layers.
const layersFolder = new URL('../../layers/', import.meta.url).pathname;

describe('fill-marks', () => {
  describe('findFillMarks()', () => {
    it('finds the Markdown marks with their line numbers', () => {
      const text =
        "# Name\n\n<!-- fill: the project's purpose -->\ntext\n<!--fill:x--> and <!-- fill: y -->\n";
      expect(findFillMarks('README.md', text)).toEqual([
        { path: 'README.md', line: 3, text: "<!-- fill: the project's purpose -->" },
        { path: 'README.md', line: 5, text: '<!--fill:x-->' },
        { path: 'README.md', line: 5, text: '<!-- fill: y -->' },
      ]);
    });

    it('finds the mark that add writes for the description inside a TOML string', () => {
      const text = `[package]\ndescription = "${ADD_DESCRIPTION}"\n`;
      expect(findFillMarks('apps/cli/Cargo.toml', text)).toEqual([
        { path: 'apps/cli/Cargo.toml', line: 2, text: ADD_DESCRIPTION },
      ]);
    });

    it("finds the description's mark in every file of the layers that takes a description", async () => {
      const paths = await Array.fromAsync(new Glob('**/*').scan({ cwd: layersFolder, dot: true }));
      const files = await Promise.all(
        paths.map(async (path) => ({
          path,
          text: await Bun.file(join(layersFolder, path)).text(),
        })),
      );
      const described = files.filter(({ text }) => text.includes('{{description}}'));
      expect(described).not.toEqual([]);
      const missed = described.filter(
        ({ path, text }) =>
          !findFillMarks(path, text.replaceAll('{{description}}', ADD_DESCRIPTION)).some(
            (mark) => mark.text === ADD_DESCRIPTION,
          ),
      );
      expect(missed.map(({ path }) => path)).toEqual([]);
    });

    it('leaves ordinary comments alone', () => {
      expect(findFillMarks('a.md', '<!-- a note -->\n<!-- filled -->\n')).toEqual([]);
    });

    it('does not search a format that has no mark', () => {
      expect(findFillMarks('a.json', '<!-- fill: x -->')).toEqual([]);
    });

    it('goes by the extension without regard to case', () => {
      expect(findFillMarks('docs/A.MD', '<!-- fill: x -->')).toHaveLength(1);
    });
  });
});
