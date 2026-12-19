// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { readChecks } from '../src/checks';

const project = '/p/project';

describe('checks', () => {
  describe('readChecks()', () => {
    it("gives each entry's steps in the file's order, named after the entry", () => {
      const text = JSON.stringify({
        'languages/rust': [
          { name: 'format check', folder: '.', command: ['cargo', 'fmt', '--check'] },
          { name: 'tests', folder: 'crates/app', command: ['cargo', 'test'] },
        ],
        other: [{ name: 'lint', folder: 'web', command: ['lint'] }],
      });
      expect(readChecks(text, project)).toEqual({
        kind: 'steps',
        steps: [
          {
            name: 'languages/rust: format check',
            cwd: project,
            argv: ['cargo', 'fmt', '--check'],
          },
          { name: 'languages/rust: tests', cwd: `${project}/crates/app`, argv: ['cargo', 'test'] },
          { name: 'other: lint', cwd: `${project}/web`, argv: ['lint'] },
        ],
      });
    });

    it('gives no steps for a file without entries', () => {
      expect(readChecks('{}\n', project)).toEqual({ kind: 'steps', steps: [] });
    });

    it('reports a missing file, and one that is not a JSON object', () => {
      expect(readChecks(undefined, project)).toEqual({
        kind: 'problems',
        problems: ["tools/checks.json is missing. The template's sync makes it."],
      });
      expect(readChecks('{', project)).toEqual({
        kind: 'problems',
        problems: ['tools/checks.json is not valid JSON.'],
      });
      expect(readChecks('[]', project)).toEqual({
        kind: 'problems',
        problems: ['tools/checks.json is not a JSON object.'],
      });
    });

    it('reports every entry and step that is not valid', () => {
      const text = JSON.stringify({
        one: 'cargo test',
        two: [
          'cargo test',
          { name: '', folder: '.', command: ['a'] },
          { name: 'n', folder: '../out', command: ['a'] },
          { name: 'n', folder: '/abs', command: ['a'] },
          { name: 'n', folder: '.', command: [] },
          { name: 'n', folder: '.', command: ['a'], extra: 1 },
        ],
      });
      expect(readChecks(text, project)).toEqual({
        kind: 'problems',
        problems: [
          'tools/checks.json: one is not a list of steps.',
          'tools/checks.json: step 1 of two is not an object.',
          'tools/checks.json: step 2 of two has no name text.',
          'tools/checks.json: step 3 of two has no folder relative to the project, inside it.',
          'tools/checks.json: step 4 of two has no folder relative to the project, inside it.',
          'tools/checks.json: step 5 of two has no command: a list of texts, the program first.',
          'tools/checks.json: step 6 of two has unknown fields: extra.',
        ],
      });
    });
  });
});
