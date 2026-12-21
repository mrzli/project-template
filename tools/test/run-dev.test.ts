import { describe, expect, it } from 'bun:test';

import type { DevInput } from '../src/bootstrap';
import { runDev } from '../src/run-dev';

// runDev with fake output, for the outcomes that run no command.
async function run(words: readonly string[]) {
  const written: string[] = [];
  const outLines: string[] = [];
  const errLines: string[] = [];
  const input: DevInput = {
    words,
    width: 80,
    processors: 1,
    projectFolder: '/p/project',
    mainCheckout: '/p/project',
    ownerFolder: '/p/mrzli-jslib',
    workingFolder: '/p/project',
    temporaryFolder: '/tmp',
    environment: {},
    bun: '/runtime/bun',
    interactive: false,
    restart: ['bun', 'dev.ts'],
    output: {
      writeOut: (chunk) => {
        written.push(typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk));
      },
      writeErr: () => {},
      out: (line) => {
        outLines.push(line);
      },
      err: (line) => {
        errLines.push(line);
      },
    },
    now: () => 0,
    sendToParent: undefined,
    events: { on: () => undefined, off: () => undefined },
    exit: (code) => {
      throw new Error(`exit ${code}`);
    },
  };
  const code = await runDev(input);
  return { code, written, outLines, errLines };
}

describe('run-dev', () => {
  describe('runDev()', () => {
    it('shows the full help as an error with exit code 2 for a bare bin/dev', async () => {
      const actual = await run([]);
      expect(actual.code).toBe(2);
      expect(actual.outLines).toEqual([]);
      expect(actual.errLines.join('\n')).toContain('Usage: bin/dev');
      expect(actual.errLines.join('\n')).toContain('verify');
      expect(actual.errLines.join('\n')).toContain('create');
    });

    it('shows the help on the standard output with exit code 0 for --help', async () => {
      const actual = await run(['--help']);
      expect(actual.code).toBe(0);
      expect(actual.outLines.join('\n')).toContain('Usage: bin/dev');
    });

    it('reports an unknown command with exit code 2', async () => {
      const actual = await run(['nothing']);
      expect(actual.code).toBe(2);
      expect(actual.errLines).not.toEqual([]);
    });

    it('reports an empty project name in --only with the usage and exit code 2', async () => {
      for (const command of ['sync', 'update-deps']) {
        const actual = await run([command, '--only', 'a,']);
        expect(actual.code).toBe(2);
        expect(actual.errLines.join('\n')).toContain('--only needs comma-separated project names.');
        expect(actual.errLines.join('\n')).toContain(`Usage: bin/dev ${command}`);
      }
    });

    it('reports a blank description with the usage and exit code 2', async () => {
      for (const [words, usage] of [
        [['create', 'o/app', '--layers', 'base', '--description', ' '], 'bin/dev create'],
        [
          ['repo', 'create', 'o/app', '--visibility', 'private', '--description', ' '],
          'bin/dev repo create',
        ],
      ] as const) {
        const actual = await run(words);
        expect(actual.code).toBe(2);
        expect(actual.errLines.join('\n')).toContain('--description needs one line of text.');
        expect(actual.errLines.join('\n')).toContain(`Usage: ${usage}`);
      }
    });

    it('reports a bad list of layers with the usage and exit code 2', async () => {
      const create = await run([
        'create',
        'o/app',
        '--layers',
        'base,,tooling',
        '--description',
        'd',
      ]);
      expect(create.code).toBe(2);
      expect(create.errLines.join('\n')).toContain('The list of layers has an empty item.');
      const add = await run(['add', 'app', 'base,base']);
      expect(add.code).toBe(2);
      expect(add.errLines.join('\n')).toContain('Usage: bin/dev add');
    });

    it('writes the completion as it is', async () => {
      const actual = await run(['__complete', 've']);
      expect(actual).toEqual({
        code: 0,
        written: ['words\nverify\nverify-layers\n'],
        outLines: [],
        errLines: [],
      });
    });
  });
});
