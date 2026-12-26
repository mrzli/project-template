// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { WorkspaceFindEffects } from '../../src/bootstrap';
import {
  checkPackageNames,
  misnamedPackages,
  type NamedPackage,
} from '../../src/typescript/package-names';

// Fake effects for a workspace in /p/app with the given package.json texts, by
// folder.
function effectsOf(manifests: Readonly<Record<string, string>>): WorkspaceFindEffects {
  const files = new Map<string, string>([
    ['/p/app/package.json', '{ "workspaces": ["apps/*", "libs/*", "libs/*/*"] }'],
    ...Object.entries(manifests).map(
      ([folder, text]) => [`/p/app/${folder}/package.json`, text] as const,
    ),
  ]);
  return {
    readText: (path) => Promise.resolve(files.get(path)),
    runStepCaptured: () =>
      Promise.resolve({
        problem: undefined,
        stdout: Object.keys(manifests)
          .map((folder) => `${folder}/package.json\0`)
          .join(''),
      }),
  };
}

describe('package-names', () => {
  describe('misnamedPackages()', () => {
    interface Example {
      readonly description: string;
      readonly input: NamedPackage;
      readonly expected: readonly string[];
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'takes the folder as the name of a package directly in libs/',
        input: { folder: 'libs/greeting', name: '@app/greeting' },
        expected: [],
      },
      {
        description: 'joins a group to the name with a hyphen',
        input: { folder: 'libs/game/rules', name: '@app/game-rules' },
        expected: [],
      },
      {
        description: 'joins every group of a deep path',
        input: { folder: 'libs/support/saves/core', name: '@app/support-saves-core' },
        expected: [],
      },
      {
        description: 'takes any scope',
        input: {
          folder: 'libs/testing/page-test',
          name: '@project-template/testing-page-test',
        },
        expected: [],
      },
      {
        description: 'takes a name without a scope',
        input: { folder: 'libs/game/rules', name: 'game-rules' },
        expected: [],
      },
      {
        description: 'leaves a package outside libs/ alone',
        input: { folder: 'apps/web', name: '@app/site' },
        expected: [],
      },
      {
        description: 'reports a name without the group',
        input: { folder: 'libs/game/rules', name: '@app/rules' },
        expected: [
          'libs/game/rules/package.json names the package "@app/rules". Its name without the scope must be "game-rules".',
        ],
      },
      {
        description: 'reports a missing name',
        input: { folder: 'libs/greeting', name: undefined },
        expected: [
          'libs/greeting/package.json has no name. Its name without the scope must be "greeting".',
        ],
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        expect(misnamedPackages([input])).toEqual(expected);
      });
    }
  });

  describe('checkPackageNames()', () => {
    it('counts the packages in libs/ and reports each wrong one', async () => {
      const effects = effectsOf({
        'apps/web': '{ "name": "@app/web" }',
        'libs/a': '{ "name": "@app/a" }',
        'libs/b': '{ "name": 5 }',
        'libs/c/d': '{ "name": "@app/d" }',
      });
      expect(await checkPackageNames('/p/app', effects)).toEqual({
        packages: 3,
        problems: [
          'libs/b/package.json has no name. Its name without the scope must be "b".',
          'libs/c/d/package.json names the package "@app/d". Its name without the scope must be "c-d".',
        ],
      });
    });

    it('reports a package.json that is not JSON', async () => {
      const effects = effectsOf({ 'libs/a': '{' });
      expect(await checkPackageNames('/p/app', effects)).toEqual({
        packages: 1,
        problems: ['libs/a/package.json is not valid JSON'],
      });
    });

    it('reports that the packages cannot be found', async () => {
      const effects: WorkspaceFindEffects = {
        ...effectsOf({}),
        readText: () => Promise.resolve(undefined),
      };
      expect(await checkPackageNames('/p/app', effects)).toEqual({
        packages: 0,
        problems: ['package.json is missing in /p/app'],
      });
    });
  });
});
