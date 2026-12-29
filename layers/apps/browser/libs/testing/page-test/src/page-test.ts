// Copied from mrzli/project-template by its sync. Edit it there.
import { expect, test as base } from '@playwright/test';

import { collectProblems } from './collect-problems';
import { missingProblems, unexpectedProblems } from './page-problems';

export { expect };

// How long the test waits at its end for a problem that it expects and that is
// still on its way, in milliseconds.
const problemTimeLimit = 2000;

// What a page test gets beside Playwright's own fixtures.
export interface PageTestFixtures {
  // Says that the test makes the page report a problem that matches the
  // pattern, such as /photo\.png/ for a missing file. The test fails when no such
  // problem comes.
  readonly expectProblem: (pattern: RegExp) => void;
}

// Playwright's test, which also fails when a page of the test's context reports
// a problem that the test does not expect.
export const test = base.extend<PageTestFixtures>({
  expectProblem: [
    async ({ context }, use): Promise<void> => {
      const problems = collectProblems(context);
      const expected: RegExp[] = [];
      await use((pattern) => {
        expected.push(pattern);
      });
      await expect
        .poll(() => missingProblems(problems, expected).map(String), {
          message: 'the problems that the test expects and the page did not report',
          timeout: problemTimeLimit,
        })
        .toEqual([]);
      const unexpected = unexpectedProblems(problems, expected);
      if (unexpected.length > 0) {
        throw new Error(
          `The page reported problems that the test does not expect:\n${unexpected.join('\n')}`,
        );
      }
    },
    { auto: true },
  ],
});
