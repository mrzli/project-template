import { describe, expect, it } from 'bun:test';

import { catalogProblem, changesRootPackages, installNewRootPackages } from '../src/root-packages';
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

  describe('catalogProblem()', () => {
    interface Example {
      readonly description: string;
      readonly input: unknown;
      readonly expected: string | undefined;
    }
    const catalog = { vitest: '1.0.0' };
    const EXAMPLES: readonly Example[] = [
      { description: 'accepts no catalog', input: { name: 'a' }, expected: undefined },
      {
        description: 'accepts one beside a list of workspaces',
        input: { workspaces: ['libs/*'], catalog },
        expected: undefined,
      },
      {
        description: 'accepts one beside an object of workspaces',
        input: { workspaces: { packages: ['libs/*'] }, catalog },
        expected: undefined,
      },
      {
        description: 'refuses one without workspaces',
        input: { catalog },
        expected: 'only with a workspaces list',
      },
      {
        description: 'refuses one beside a catalog inside workspaces',
        input: { workspaces: { packages: [], catalog }, catalog },
        expected: 'ignores beside a catalog inside workspaces',
      },
      {
        description: 'refuses one beside named catalogs inside workspaces',
        input: { workspaces: { packages: [], catalogs: { a: catalog } }, catalog },
        expected: 'ignores beside a catalog inside workspaces',
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const actual = catalogProblem(JSON.stringify(input));
        if (expected === undefined) {
          expect(actual).toBeUndefined();
        } else {
          expect(actual).toContain(expected);
        }
      });
    }
  });

  describe('installNewRootPackages()', () => {
    it("links the libraries where the project's own bin/dev finds them", async () => {
      const world = worldOf({ ...LINKING, stdout: { 'git rev-parse': `${PROJECT}/.git\n` } });
      expect(await installNewRootPackages(PROJECT, '/bun', world.effects)).toBeUndefined();
      expect(world.done).toEqual([
        `link ${PROJECT}/.links/mrzli-jslib/text /p/mrzli-jslib/text`,
        `run ${PROJECT}: /bun install`,
      ]);
    });

    it('gives the problem of a folder that is no Git repository', async () => {
      const world = worldOf({ ...LINKING, failing: ['git rev-parse'] });
      expect(await installNewRootPackages(PROJECT, '/bun', world.effects)).toBe(
        `could not find the main checkout of ${PROJECT}: git rev-parse failed`,
      );
    });
  });
});
