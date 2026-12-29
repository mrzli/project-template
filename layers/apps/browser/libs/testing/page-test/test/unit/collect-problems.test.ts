// Copied from mrzli/project-template by its sync. Edit it there.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vitest';

const PACKAGE = fileURLToPath(new URL('../..', import.meta.url));

// What the function collects is tested in test/page/page-test.test.ts, in a browser.
describe('collect-problems', () => {
  it('is an entry of the package that Node loads as it is', async () => {
    const code = `
      import { collectProblems } from '@project-template/testing-page-test/collect-problems';
      console.log(typeof collectProblems);
    `;
    const actual = await promisify(execFile)('node', ['--input-type=module', '--eval', code], {
      cwd: PACKAGE,
    });
    expect(actual.stdout).toBe('function\n');
  });
});
