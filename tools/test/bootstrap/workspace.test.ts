// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { Step } from '../../src/bootstrap/steps';
import {
  linkWorkspaceLibraries,
  workspaceFolders,
  workspacePatterns,
} from '../../src/bootstrap/workspace';

const link = (name: string) => ({ [`@x/${name}`]: `link:.links/mrzli-jslib/${name}` });

// Fake effects over the files, in an owner folder that holds the libraries a
// and b, set up. Git lists the package.json files, and gone, which it still
// tracks.
function effectsOf(files: Readonly<Record<string, string>>, gitProblem?: string) {
  const links: string[] = [];
  const steps: Step[] = [];
  const there = [
    '/owner',
    '/owner/a',
    '/owner/a/node_modules',
    '/owner/b',
    '/owner/b/node_modules',
  ];
  return {
    links,
    steps,
    effects: {
      link: {
        pathExists: (path: string) => Promise.resolve(there.includes(path)),
        readLink: () => Promise.resolve(undefined),
        listFolder: () => Promise.resolve(undefined),
        replaceLink: (path: string, target: string) => {
          links.push(`${path} -> ${target}`);
          return Promise.resolve();
        },
        removeLink: () => Promise.reject(new Error('no link to remove')),
        removeEmptyFolder: () => Promise.reject(new Error('no folder to remove')),
      },
      readText: (path: string) => Promise.resolve(files[path]),
      runStepCaptured: (step: Step) => {
        steps.push(step);
        const listed = [...Object.keys(files), '/p/libs/gone/package.json'];
        return Promise.resolve({
          problem: gitProblem,
          stdout: listed.map((path) => `${path.slice('/p/'.length)}\0`).join(''),
        });
      },
    },
  };
}

describe('workspace', () => {
  describe('linkWorkspaceLibraries()', () => {
    it('links the libraries of the root and of each package of the workspace', async () => {
      const world = effectsOf({
        '/p/package.json': JSON.stringify({ workspaces: ['libs/*'], devDependencies: link('a') }),
        '/p/libs/one/package.json': JSON.stringify({ dependencies: link('b') }),
        '/p/libs/two/package.json': '{}',
        '/p/tools/package.json': JSON.stringify({ dependencies: link('missing') }),
      });
      expect(await linkWorkspaceLibraries('/p', '/owner', world.effects)).toBeUndefined();
      expect(world.links).toEqual([
        '/p/.links/mrzli-jslib/a -> /owner/a',
        '/p/libs/one/.links/mrzli-jslib/b -> /owner/b',
      ]);
    });

    it('links only the root package when it has no workspace, without asking Git', async () => {
      const world = effectsOf({
        '/p/package.json': JSON.stringify({ dependencies: link('a') }),
        '/p/libs/one/package.json': JSON.stringify({ dependencies: link('b') }),
      });
      expect(await linkWorkspaceLibraries('/p', '/owner', world.effects)).toBeUndefined();
      expect(world.links).toEqual(['/p/.links/mrzli-jslib/a -> /owner/a']);
      expect(world.steps).toEqual([]);
    });

    it('gives the problem of a package, with its folder', async () => {
      const world = effectsOf({
        '/p/package.json': JSON.stringify({ workspaces: ['libs/*'] }),
        '/p/libs/one/package.json': JSON.stringify({ dependencies: link('missing') }),
      });
      expect(await linkWorkspaceLibraries('/p', '/owner', world.effects)).toBe(
        'libs/one: the library missing is missing in /owner',
      );
    });

    it('refuses a pattern that leaves the project, and links nothing below it', async () => {
      const world = effectsOf({
        '/p/package.json': JSON.stringify({ workspaces: ['libs/*', 'libs/../../shared'] }),
      });
      expect(await linkWorkspaceLibraries('/p', '/owner', world.effects)).toBe(
        'the workspaces pattern libs/../../shared in /p/package.json leaves the project, whose packages must be inside it',
      );
    });

    it('gives the problem of a root package.json that is missing or no JSON, and of Git', async () => {
      expect(await linkWorkspaceLibraries('/p', '/owner', effectsOf({}).effects)).toBe(
        'package.json is missing in /p',
      );
      expect(
        await linkWorkspaceLibraries('/p', '/owner', effectsOf({ '/p/package.json': '{' }).effects),
      ).toBe('/p/package.json is not valid JSON');
      const files = { '/p/package.json': JSON.stringify({ workspaces: ['libs/*'] }) };
      expect(
        await linkWorkspaceLibraries('/p', '/owner', effectsOf(files, 'git failed').effects),
      ).toBe('git failed');
    });
  });

  describe('workspacePatterns()', () => {
    it('gives the list, also as packages of an object, and none without a workspace', () => {
      expect(workspacePatterns({ workspaces: ['a/*', 'b'] })).toEqual(['a/*', 'b']);
      expect(workspacePatterns({ workspaces: { packages: ['a/*'], catalog: {} } })).toEqual([
        'a/*',
      ]);
      expect(workspacePatterns({ name: 'lone' })).toEqual([]);
    });
  });

  describe('workspaceFolders()', () => {
    const folders = ['.', 'apps/web', 'apps/web/fe', 'libs/fe/a', 'libs/fe/a/test/b', 'tools'];
    interface Example {
      readonly description: string;
      readonly input: readonly string[];
      readonly expected: readonly string[];
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'matches one level with *', input: ['apps/*'], expected: ['apps/web'] },
      {
        description: 'matches a folder between, and every level with **',
        input: ['apps/*/fe', 'libs/fe/**'],
        expected: ['apps/web/fe', 'libs/fe/a', 'libs/fe/a/test/b'],
      },
      { description: 'takes a path as it is', input: ['./tools/'], expected: ['tools'] },
      {
        description: 'takes a path that is not in its shortest form',
        input: ['apps//web', 'libs/../tools'],
        expected: ['apps/web', 'tools'],
      },
      {
        description: 'matches the folder itself for a pattern below it',
        input: ['apps/web/**'],
        expected: ['apps/web', 'apps/web/fe'],
      },
      {
        description: 'does not count that folder as listed by its path',
        input: ['apps/web/**', '!apps/web'],
        expected: ['apps/web/fe'],
      },
      {
        description: 'leaves out what a negative pattern matches, wherever it is',
        input: ['!libs/**/test/**', 'libs/**'],
        expected: ['libs/fe/a'],
      },
      {
        description: 'leaves out the folder itself for a negative pattern below it',
        input: ['apps/**', '!apps/web/fe/**'],
        expected: ['apps/web'],
      },
      {
        description: 'keeps a folder listed by its path that a negative pattern matches',
        input: ['apps/web', 'apps/**', '!apps/**'],
        expected: ['apps/web'],
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        expect(workspaceFolders(input, folders)).toEqual([...expected]);
      });
    }
  });
});
