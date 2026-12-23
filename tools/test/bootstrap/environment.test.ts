// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { withoutVariables } from '../../src/bootstrap/environment';

describe('environment', () => {
  describe('withoutVariables()', () => {
    it('removes the named variables and keeps the others', () => {
      const environment = { PATH: '/bin', GIT_DIR: '/r/.git', GIT_EDITOR: 'vi' };
      const actual = withoutVariables(environment, ['GIT_DIR', 'GIT_WORK_TREE']);
      expect(actual).toStrictEqual({ PATH: '/bin', GIT_EDITOR: 'vi' });
      expect(environment.GIT_DIR).toBe('/r/.git');
    });
  });
});
