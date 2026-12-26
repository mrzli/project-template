// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'vitest';

import { missingProblems, unexpectedProblems } from '../../src/page-problems';

const PROBLEMS = ['status 404: GET http://page/a.png', 'uncaught error: Error: broken'] as const;

describe('page-problems', () => {
  describe('unexpectedProblems()', () => {
    it('gives every problem to a test that expects none', () => {
      const actual = unexpectedProblems(PROBLEMS, []);
      expect(actual).toEqual(PROBLEMS);
    });

    it('leaves out the problems that a pattern matches', () => {
      const actual = unexpectedProblems([...PROBLEMS, PROBLEMS[0]], [/a\.png/g]);
      expect(actual).toEqual([PROBLEMS[1]]);
    });
  });

  describe('missingProblems()', () => {
    it('gives the patterns that no problem matches', () => {
      const actual = missingProblems(PROBLEMS, [/a\.png/, /b\.png/]);
      expect(actual).toEqual([/b\.png/]);
    });

    it('gives none to a test that expects none', () => {
      const actual = missingProblems(PROBLEMS, []);
      expect(actual).toEqual([]);
    });
  });
});
