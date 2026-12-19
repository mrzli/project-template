import { describe, expect, it } from 'bun:test';

import { findFillMarks } from '../src/fill-marks';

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
