// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { Step } from '../../src/bootstrap';
import { configFolders, type ConfigFoldersEffects } from '../../src/browser/config-folders';

function effectsOf(
  listed: readonly string[],
  deleted: readonly string[] = [],
  problem?: string,
): ConfigFoldersEffects {
  return {
    readText: (path) => Promise.resolve(deleted.includes(path) ? undefined : ''),
    runStepCaptured: (step: Step) =>
      Promise.resolve({
        problem,
        stdout: step.argv.at(-1) === ':(glob)**/a.config.ts' ? listed.join('\0') : '',
      }),
  };
}

describe('config-folders', () => {
  describe('configFolders()', () => {
    it('gives each folder with the file once, sorted', async () => {
      const effects = effectsOf([
        'libs/b/a.config.ts',
        'apps/x/fe/a.config.ts',
        'libs/b/a.config.ts',
      ]);
      const actual = await configFolders('/p', 'a.config.ts', effects);
      expect(actual).toEqual(['apps/x/fe', 'libs/b']);
    });

    it('leaves out a file that the checkout has deleted', async () => {
      const effects = effectsOf(['a/a.config.ts', 'b/a.config.ts'], ['/p/a/a.config.ts']);
      const actual = await configFolders('/p', 'a.config.ts', effects);
      expect(actual).toEqual(['b']);
    });

    it('gives none without such a file', async () => {
      const actual = await configFolders('/p', 'a.config.ts', effectsOf([]));
      expect(actual).toEqual([]);
    });

    it('gives the problem when Git cannot list the files', async () => {
      const effects = effectsOf([], [], 'git ls-files failed (exit status 128)');
      const actual = await configFolders('/p', 'a.config.ts', effects);
      expect(actual).toBe('git ls-files failed (exit status 128)');
    });
  });
});
