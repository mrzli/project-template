// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { Step } from '../../src/bootstrap/steps';
import {
  installWorkspace,
  linkWorkspaceLibraries,
  type LockfileMode,
  workspaceFolders,
  workspacePackageFolders,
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
  describe('workspacePackageFolders()', () => {
    const find = (files: Readonly<Record<string, string>>, gitProblem?: string) =>
      workspacePackageFolders('/p', effectsOf(files, gitProblem).effects);

    it('gives the folders that the patterns match, without a removed or a deleted one', async () => {
      const files = {
        '/p/package.json': JSON.stringify({ workspaces: ['libs/*', '!libs/two'] }),
        '/p/libs/one/package.json': '{}',
        '/p/libs/two/package.json': '{}',
        '/p/tools/package.json': '{}',
      };
      expect(await find(files)).toEqual({ kind: 'found', folders: ['libs/one'] });
    });

    it('sorts the folders, whatever order Git lists them in', async () => {
      const files = {
        '/p/package.json': JSON.stringify({ workspaces: ['libs/*'] }),
        '/p/libs/two/package.json': '{}',
        '/p/libs/one/package.json': '{}',
      };
      expect(await find(files)).toEqual({ kind: 'found', folders: ['libs/one', 'libs/two'] });
    });

    it('gives none for a root without a workspace', async () => {
      expect(await find({ '/p/package.json': '{}', '/p/libs/one/package.json': '{}' })).toEqual({
        kind: 'found',
        folders: [],
      });
    });

    it('gives the problem of a pattern that leaves the project', async () => {
      expect(await find({ '/p/package.json': JSON.stringify({ workspaces: ['../x'] }) })).toEqual({
        kind: 'problem',
        problem:
          'the workspaces pattern ../x in /p/package.json is not a path inside the project, relative to it',
      });
    });

    it('gives the problem of a root package.json that is missing or no JSON, and of Git', async () => {
      expect(await find({})).toEqual({
        kind: 'problem',
        problem: 'package.json is missing in /p',
      });
      expect(await find({ '/p/package.json': '{' })).toEqual({
        kind: 'problem',
        problem: '/p/package.json is not valid JSON',
      });
      expect(await find({ '/p/package.json': '[]' })).toEqual({
        kind: 'problem',
        problem: '/p/package.json is not an object',
      });
      const files = { '/p/package.json': JSON.stringify({ workspaces: ['libs/*'] }) };
      expect(await find(files, 'git failed')).toEqual({ kind: 'problem', problem: 'git failed' });
    });
  });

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

    it('refuses a pattern that is absolute or leaves the project', async () => {
      for (const pattern of ['libs/../../shared', '/p/libs/*']) {
        const world = effectsOf({
          '/p/package.json': JSON.stringify({ workspaces: ['libs/*', pattern] }),
        });
        expect(await linkWorkspaceLibraries('/p', '/owner', world.effects)).toBe(
          `the workspaces pattern ${pattern} in /p/package.json is not a path inside the project, relative to it`,
        );
      }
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

  describe('installWorkspace()', () => {
    const manifest = (name: string) => ({
      '/p/package.json': JSON.stringify({ dependencies: link(name) }),
    });
    const install = async (
      files: Readonly<Record<string, string>>,
      lockfile: LockfileMode,
      problem?: string,
    ) => {
      const { links, effects } = effectsOf(files);
      const done: string[] = [];
      const actual = await installWorkspace('/p', '/owner', '/bun', lockfile, {
        ...effects,
        runStep: ({ cwd, argv }: Step) => {
          done.push(`${String(links.length)} links, ${cwd}: ${argv.join(' ')}`);
          return Promise.resolve({ problem });
        },
      });
      return { actual, done };
    };

    it('links the libraries, then installs, with the lockfile frozen when asked', async () => {
      expect(await install(manifest('a'), 'update')).toEqual({
        actual: undefined,
        done: ['1 links, /p: /bun install'],
      });
      expect(await install(manifest('a'), 'frozen')).toEqual({
        actual: undefined,
        done: ['1 links, /p: /bun install --frozen-lockfile'],
      });
    });

    it('installs nothing when a library cannot be linked', async () => {
      expect(await install(manifest('missing'), 'update')).toEqual({
        actual: 'could not link the libraries: the library missing is missing in /owner',
        done: [],
      });
    });

    it('gives the problem of the install', async () => {
      const { actual } = await install(manifest('a'), 'update', 'exit status 1');
      expect(actual).toBe('bun install in /p failed: exit status 1');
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
