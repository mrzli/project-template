import { describe, expect, it } from 'bun:test';

import { shellWord } from '../src/shell';

describe('shell', () => {
  describe('shellWord()', () => {
    it('writes a word of plain characters as it is', () => {
      expect(shellWord('/work/mrzli/my-app')).toBe('/work/mrzli/my-app');
    });

    it("quotes a word with spaces, $, backticks, ! and ', writing ' as '\\''", () => {
      expect(shellWord("It's $HOME, `id` and !1")).toBe("'It'\\''s $HOME, `id` and !1'");
    });

    it('quotes an empty word', () => {
      expect(shellWord('')).toBe("''");
    });

    it('quotes a word that a shell would expand, such as ~ or *', () => {
      expect(shellWord('~/a')).toBe("'~/a'");
      expect(shellWord('a*')).toBe("'a*'");
    });
  });
});
