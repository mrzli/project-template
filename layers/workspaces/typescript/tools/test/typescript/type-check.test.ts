// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { Step } from '../../src/bootstrap';
import {
  checkTypes,
  readOutput,
  type TypeCheckEffects,
  typeScriptFiles,
} from '../../src/typescript/type-check';

const PROJECT = '/p/app';

interface World {
  // The files that Git lists, and those of them that are deleted.
  readonly listed: readonly string[];
  readonly deleted?: readonly string[];
  // The compiler's output for each configuration.
  readonly output?: Readonly<Record<string, string>>;
  // The names of the steps that fail.
  readonly failing?: readonly string[];
}

function worldOf(world: World) {
  const ran: string[] = [];
  let running = 0;
  const most = { atOnce: 0 };
  const effects: TypeCheckEffects = {
    runStepCaptured: async (step: Step) => {
      ran.push(`${step.cwd}: ${step.argv.join(' ')}`);
      running += 1;
      most.atOnce = Math.max(most.atOnce, running);
      await Promise.resolve();
      running -= 1;
      const problem =
        world.failing?.includes(step.name) === true
          ? `${step.name} failed (exit status 2)`
          : undefined;
      if (step.name === 'git ls-files') {
        const files = step.argv.includes('--deleted') ? (world.deleted ?? []) : world.listed;
        return { problem, stdout: files.map((path) => `${path}\0`).join('') };
      }
      return { problem, stdout: world.output?.[step.name] ?? '' };
    },
  };
  return { ran, most, effects };
}

describe('type-check', () => {
  describe('typeScriptFiles()', () => {
    it('gives the configurations and the TypeScript files outside tools/', () => {
      const listed = [
        'tsconfig.json',
        'tsconfig.base.json',
        'vitest.config.ts',
        'libs/a/src/tsconfig.json',
        'libs/a/src/a.ts',
        'libs/a/src/b.tsx',
        'libs/a/src/c.mts',
        'libs/a/src/d.cts',
        'libs/a/src/e.js',
        'libs/a/tools/f.ts',
        'tools/tsconfig.json',
        'tools/src/dev.ts',
      ];
      expect(typeScriptFiles(listed, new Set())).toEqual({
        configs: ['tsconfig.json', 'libs/a/src/tsconfig.json'],
        sources: [
          'vitest.config.ts',
          'libs/a/src/a.ts',
          'libs/a/src/b.tsx',
          'libs/a/src/c.mts',
          'libs/a/src/d.cts',
          'libs/a/tools/f.ts',
        ],
      });
    });

    it('leaves out deleted files, and gives a file that Git lists twice once', () => {
      const listed = ['a.ts', 'b.ts', 'b.ts', 'old/tsconfig.json'];
      const actual = typeScriptFiles(listed, new Set(['a.ts', 'old/tsconfig.json']));
      expect(actual).toEqual({ configs: [], sources: ['b.ts'] });
    });
  });

  describe('readOutput()', () => {
    it("tells the files read from the compiler's diagnostics", () => {
      const output = [
        "src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'.",
        '  The next line of the message.',
        '/p/app/node_modules/typescript/lib/lib.es5.d.ts',
        '/p/app/src/a.ts',
        '',
      ].join('\n');
      expect(readOutput(output, PROJECT)).toEqual({
        files: ['node_modules/typescript/lib/lib.es5.d.ts', 'src/a.ts'],
        diagnostics: [
          "src/a.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'.\n  The next line of the message.",
        ],
      });
    });
  });

  describe('checkTypes()', () => {
    const listed = [
      'libs/a/src/tsconfig.json',
      'libs/a/src/a.ts',
      'libs/b/src/tsconfig.json',
      'libs/b/src/b.ts',
    ];
    const output = {
      'libs/a/src/tsconfig.json': '/p/app/libs/a/src/a.ts\n',
      'libs/b/src/tsconfig.json': '/p/app/libs/a/src/a.ts\n/p/app/libs/b/src/b.ts\n',
    };

    it("runs the root's compiler for each configuration, from the root", async () => {
      const world = worldOf({ listed, output });
      expect(await checkTypes(PROJECT, 2, world.effects)).toEqual({
        configs: 2,
        files: 2,
        problems: [],
      });
      expect(world.ran).toContain(
        '/p/app: /p/app/node_modules/.bin/tsc --noEmit --listFiles --pretty false -p libs/a/src/tsconfig.json',
      );
    });

    it('runs at most the given number side by side', async () => {
      const configs = Array.from({ length: 7 }, (_, index) => `libs/${index}/tsconfig.json`);
      const world = worldOf({ listed: configs });
      expect((await checkTypes(PROJECT, 3, world.effects)).configs).toBe(7);
      expect(world.most.atOnce).toBe(3);
      // The two lists of files, then each configuration once.
      expect(world.ran).toHaveLength(9);
    });

    it('gives each diagnostic once, and the configurations that fail', async () => {
      const configs = ['libs/a/src/tsconfig.json', 'libs/b/src/tsconfig.json'] as const;
      const error = 'libs/a/src/a.ts(1,7): error TS2322: Wrong.';
      const world = worldOf({
        listed,
        output: {
          [configs[0]]: `${error}\n${output[configs[0]]}`,
          [configs[1]]: `${error}\n${output[configs[1]]}`,
        },
        failing: configs,
      });
      expect((await checkTypes(PROJECT, 2, world.effects)).problems).toEqual([
        error,
        'libs/a/src/tsconfig.json failed (exit status 2)',
        'libs/b/src/tsconfig.json failed (exit status 2)',
      ]);
    });

    it('fails for a TypeScript file that no configuration covers', async () => {
      const world = worldOf({ listed: [...listed, 'libs/b/stray.ts'], output });
      expect(await checkTypes(PROJECT, 2, world.effects)).toEqual({
        configs: 2,
        files: 2,
        problems: [
          'libs/b/stray.ts is in no tsconfig.json, so nothing checks its types. Add it to one.',
        ],
      });
    });

    it('names no uncovered file when a compiler did not run', async () => {
      const world = worldOf({ listed, failing: ['libs/a/src/tsconfig.json'] });
      expect((await checkTypes(PROJECT, 2, world.effects)).problems).toEqual([
        'libs/a/src/tsconfig.json failed (exit status 2)',
      ]);
    });

    it('fails when Git cannot list the files', async () => {
      const world = worldOf({ listed, failing: ['git ls-files'] });
      expect((await checkTypes(PROJECT, 2, world.effects)).problems).toEqual([
        'git ls-files failed (exit status 2)',
      ]);
    });
  });
});
