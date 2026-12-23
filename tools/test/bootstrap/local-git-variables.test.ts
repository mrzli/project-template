// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { findLocalGitVariables } from '../../src/bootstrap/local-git-variables';
import type { Step, StepEnd } from '../../src/bootstrap/steps';

describe('local-git-variables', () => {
  describe('findLocalGitVariables()', () => {
    it('asks Git for the list, one name on each line', async () => {
      const steps: Step[] = [];
      const actual = await findLocalGitVariables('/p/project', (step) => {
        steps.push(step);
        return Promise.resolve({ problem: undefined, stdout: 'GIT_DIR\nGIT_WORK_TREE\n' });
      });
      expect(actual).toEqual({ kind: 'found', names: ['GIT_DIR', 'GIT_WORK_TREE'] });
      expect(steps).toEqual([
        {
          name: 'git rev-parse',
          cwd: '/p/project',
          argv: ['git', 'rev-parse', '--local-env-vars'],
        },
      ]);
    });

    it('reports a problem when Git cannot give the list', async () => {
      const failed: StepEnd = { problem: 'git rev-parse failed (exit status 128)', stdout: '' };
      const actual = await findLocalGitVariables('/somewhere', () => Promise.resolve(failed));
      expect(actual).toEqual({
        kind: 'problem',
        message:
          "could not list Git's repository variables in /somewhere: git rev-parse failed (exit status 128)",
      });
    });
  });
});
