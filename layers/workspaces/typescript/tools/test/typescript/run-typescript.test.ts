// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { runTypeScript, type TypeScriptEffects } from '../../src/typescript/run-typescript';
import { type InstallWorld, worldOf } from './install-world';

const PLACES = { projectFolder: '/p/me/app', bun: '/bun', typeChecksAtOnce: 1 } as const;

function effectsOf(world: InstallWorld) {
  const shown: string[] = [];
  const { done, effects } = worldOf(world);
  const all: TypeScriptEffects = {
    ...effects,
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
  };
  return { done, shown, effects: all };
}

describe('run-typescript', () => {
  describe('runTypeScript()', () => {
    it('installs the packages, with the lockfile frozen when asked', async () => {
      const world = effectsOf({});
      expect(await runTypeScript(['install'], PLACES, world.effects)).toBe(0);
      expect(world.done.at(-1)).toBe('/p/me/app: /bun install');
      expect(await runTypeScript(['install', '--frozen-lockfile'], PLACES, world.effects)).toBe(0);
      expect(world.done.at(-1)).toBe('/p/me/app: /bun install --frozen-lockfile');
    });

    it('shows the problems and exits 1', async () => {
      const world = effectsOf({ installProblem: 'exit status 1' });
      expect(await runTypeScript(['install'], PLACES, world.effects)).toBe(1);
      expect(world.shown).toEqual(['err: bun install in /p/me/app failed: exit status 1']);
    });

    it('checks the types and says how much it checked', async () => {
      const world = effectsOf({});
      expect(await runTypeScript(['type-check'], PLACES, world.effects)).toBe(0);
      expect(world.shown).toEqual(['out: Checked 0 files with 0 configurations.']);
    });

    it('checks the package names and says how many it checked', async () => {
      const world = effectsOf({});
      expect(await runTypeScript(['package-names'], PLACES, world.effects)).toBe(0);
      expect(world.shown).toEqual(['out: Checked the names of the packages in libs/: 1.']);
    });

    it('exits 1 for a wrong package name', async () => {
      const world = effectsOf({ packageName: '@app/b' });
      expect(await runTypeScript(['package-names'], PLACES, world.effects)).toBe(1);
      expect(world.shown).toEqual([
        'err: libs/a/package.json names the package "@app/b". Its name without the scope must be "a".',
      ]);
    });

    it('exits 2 for words that are no command', async () => {
      for (const words of [[], ['check'], ['type-check', 'more']]) {
        const world = effectsOf({});
        expect(await runTypeScript(words, PLACES, world.effects)).toBe(2);
        expect(world.shown).toEqual([
          'err: Usage: bun tools/src/typescript/main.ts install [--frozen-lockfile] | type-check | package-names',
        ]);
      }
    });
  });
});
