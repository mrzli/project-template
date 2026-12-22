import { describe, expect, it } from 'bun:test';

import {
  changesRootPackages,
  installNewRootPackages,
  installRootPackages,
} from '../src/root-packages';
import { worldOf, type World } from './world-fixture';

const PROJECT = '/p/mrzli/app';
const LINKING: World = {
  files: {
    [`${PROJECT}/package.json`]: JSON.stringify({
      dependencies: { text: 'link:.links/mrzli-jslib/text' },
    }),
  },
};

describe('root-packages', () => {
  describe('changesRootPackages()', () => {
    interface Example {
      readonly description: string;
      readonly input: readonly string[];
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'counts the one at the root', input: ['package.json'], expected: true },
      {
        description: 'counts one of the workspace',
        input: ['README.md', 'libs/greeting/package.json'],
        expected: true,
      },
      {
        description: "does not count the tooling's, which has a lockfile of its own",
        input: ['tools/package.json', 'tools/test/fixture/package.json'],
        expected: false,
      },
      { description: 'counts no other file', input: ['src/package.json.ts'], expected: false },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        expect(changesRootPackages(input)).toBe(expected);
      });
    }
  });

  describe('installRootPackages()', () => {
    it('links the libraries, then installs without a frozen lockfile', async () => {
      const world = worldOf(LINKING);
      expect(await installRootPackages(PROJECT, '/owner', '/bun', world.effects)).toBeUndefined();
      expect(world.done).toEqual([
        `link ${PROJECT}/.links/mrzli-jslib/text /owner/text`,
        `run ${PROJECT}: /bun install`,
      ]);
    });

    it('installs nothing when the libraries cannot be linked', async () => {
      const world = worldOf({ files: {} });
      expect(await installRootPackages(PROJECT, '/owner', '/bun', world.effects)).toBe(
        `could not link the libraries: package.json is missing in ${PROJECT}`,
      );
      expect(world.done).toEqual([]);
    });
  });

  describe('installNewRootPackages()', () => {
    it("links the libraries where the project's own bin/dev finds them", async () => {
      const world = worldOf({ ...LINKING, stdout: { 'git rev-parse': `${PROJECT}/.git\n` } });
      expect(await installNewRootPackages(PROJECT, '/bun', world.effects)).toBeUndefined();
      expect(world.done[0]).toBe(`link ${PROJECT}/.links/mrzli-jslib/text /p/mrzli-jslib/text`);
    });

    it('gives the problem of a folder that is no Git repository', async () => {
      const world = worldOf({ ...LINKING, failing: ['git rev-parse'] });
      expect(await installNewRootPackages(PROJECT, '/bun', world.effects)).toBe(
        `could not find the main checkout of ${PROJECT}: git rev-parse failed`,
      );
    });
  });
});
