import { describe, expect, it } from 'bun:test';

import { runRepoCreate } from '../src/run-repo-create';
import { worldOf, type World } from './world-fixture';

const KINDS: World['kinds'] = {
  '/work/mrzli/my-app': 'folder',
  '/work/mrzli/my-app/.git': 'folder',
};

const ARGS = { path: 'mrzli/my-app', visibility: 'public', description: 'My app.' } as const;

describe('run-repo-create', () => {
  describe('runRepoCreate()', () => {
    it('creates the repository from the path and sets origin, and pushes nothing', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runRepoCreate('/work', ARGS, world.effects)).toBe(0);
      expect(world.done).toEqual([
        'run /work/mrzli/my-app: gh repo create mrzli/my-app --public --description=My app.',
        'run /work/mrzli/my-app: git remote add origin git@github.com:mrzli/my-app.git',
      ]);
      expect(world.shown.at(-1)).toBe(
        'out: To push, once the starting files are filled in: git -C /work/mrzli/my-app push -u origin master',
      );
    });

    it('changes nothing when the project has an origin already', async () => {
      const world = worldOf({ kinds: KINDS, stdout: { 'list remotes': 'origin\n' } });
      expect(await runRepoCreate('/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        'err: my-app has an origin remote already',
        'err: repo create failed; nothing was changed',
      ]);
    });

    it('changes nothing when the repository exists, gh is logged out, or the folder is no repository', async () => {
      const exists = worldOf({
        kinds: KINDS,
        stdout: { 'list repositories': '[{"name":"my-app"}]' },
      });
      expect(await runRepoCreate('/work', ARGS, exists.effects)).toBe(1);
      expect(exists.done).toEqual([]);

      const loggedOut = worldOf({ kinds: KINDS, failing: ['check the GitHub login'] });
      expect(await runRepoCreate('/work', ARGS, loggedOut.effects)).toBe(1);
      expect(loggedOut.done).toEqual([]);

      const noGit = worldOf({ kinds: { '/work/mrzli/my-app': 'folder' } });
      expect(await runRepoCreate('/work', ARGS, noGit.effects)).toBe(1);
      expect(noGit.shown[0]).toContain('is not a Git repository');

      const missing = worldOf();
      expect(await runRepoCreate('/work', ARGS, missing.effects)).toBe(1);
      expect(missing.shown[0]).toBe('err: /work/mrzli/my-app is not an existing folder');
    });

    it('reports a failed creation, and a repository that was made but not connected', async () => {
      const failed = worldOf({
        kinds: KINDS,
        ends: { 'create GitHub repository': { status: 1, problem: 'exit status 1' } },
      });
      expect(await runRepoCreate('/work', ARGS, failed.effects)).toBe(1);
      expect(failed.done).toHaveLength(1);
      expect(failed.shown.at(-1)).toContain('Nothing was connected');

      const unconnected = worldOf({
        kinds: KINDS,
        ends: { 'set origin remote': { status: 2, problem: 'exit status 2' } },
      });
      expect(await runRepoCreate('/work', ARGS, unconnected.effects)).toBe(2);
      expect(unconnected.shown.at(-1)).toContain('was created, but origin is not set');
    });
  });
});
