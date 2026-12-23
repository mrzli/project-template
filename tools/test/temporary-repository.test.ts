// Copied from mrzli/project-template by its sync. Edit it there.
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initRepository } from './temporary-repository';

let folder = '';

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'temporary-repository-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe('temporary-repository', () => {
  describe('initRepository()', () => {
    it('makes the repository in the folder, on the branch', async () => {
      await initRepository(folder, 'probe-branch', Bun.env);
      expect(await readFile(join(folder, '.git/HEAD'), 'utf8')).toBe(
        'ref: refs/heads/probe-branch\n',
      );
    });

    it('leaves the repository that GIT_DIR names unchanged', async () => {
      const other = await mkdtemp(join(folder, 'other-'));
      const asked = await mkdtemp(join(folder, 'asked-'));
      await initRepository(other, 'main', Bun.env);
      // git init on a Git folder that is not named .git, as a linked
      // worktree's is not, marks its repository as bare.
      const gitFolder = join(other, 'git-folder');
      await rename(join(other, '.git'), gitFolder);
      const config = await readFile(join(gitFolder, 'config'), 'utf8');

      await initRepository(asked, 'main', { ...Bun.env, GIT_DIR: gitFolder });

      expect(await readFile(join(gitFolder, 'config'), 'utf8')).toBe(config);
      expect(await Bun.file(join(asked, '.git/HEAD')).exists()).toBe(true);
    });

    it('throws when Git fails', async () => {
      const made = initRepository(folder, 'a..b', Bun.env);
      await expect(made).rejects.toThrow('git init failed');
    });
  });
});
