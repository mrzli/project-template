// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { installPackages } from '../../src/typescript/packages';
import { worldOf } from './install-world';

describe('packages', () => {
  describe('installPackages()', () => {
    it("links each package's libraries from beside the owner folder, then installs", async () => {
      const world = worldOf({});
      expect(await installPackages('/p/me/app', '/bun', 'frozen', world.effects)).toEqual([]);
      expect(world.done).toEqual([
        'link /p/me/app/libs/a/.links/mrzli-jslib/text /p/mrzli-jslib/text',
        '/p/me/app: /bun install --frozen-lockfile',
      ]);
    });

    it('lets bun write the lockfile in an update', async () => {
      const world = worldOf({});
      expect(await installPackages('/p/me/app', '/bun', 'update', world.effects)).toEqual([]);
      expect(world.done.at(-1)).toBe('/p/me/app: /bun install');
    });

    it('says how to update the lockfile when a frozen install fails', async () => {
      const world = worldOf({ installProblem: 'exit status 1' });
      expect(await installPackages('/p/me/app', '/bun', 'frozen', world.effects)).toEqual([
        'bun install failed: exit status 1',
        'After a change to a package.json, run "bun tools/src/typescript/main.ts install", which updates bun.lock, and commit it.',
      ]);
      expect(await installPackages('/p/me/app', '/bun', 'update', world.effects)).toEqual([
        'bun install failed: exit status 1',
      ]);
    });

    it('installs nothing when a library is missing', async () => {
      const world = worldOf({ libraryExists: false });
      const actual = await installPackages('/p/me/app', '/bun', 'frozen', world.effects);
      expect(actual).toHaveLength(1);
      expect(actual[0]).toStartWith('Could not link the libraries: libs/a: ');
      expect(world.done).toEqual([]);
    });
  });
});
