// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { runImports } from '../../src/imports/run-imports';

interface Run {
  readonly status: number;
  readonly out: readonly string[];
  readonly err: readonly string[];
}

// Runs the command on a project whose one file, src/a.ts, holds text, beside a
// src/b.ts that Git lists.
async function run(text: string): Promise<Run> {
  const out: string[] = [];
  const err: string[] = [];
  const status = await runImports('/project', {
    out: (line) => {
      out.push(line);
    },
    err: (line) => {
      err.push(line);
    },
    readText: (path) => Promise.resolve(path.endsWith('a.ts') ? text : ''),
    runStepCaptured: (step) =>
      Promise.resolve({
        problem: undefined,
        stdout: step.argv.includes('--deleted') ? '' : 'src/a.ts\0src/b.ts\0',
      }),
  });
  return { status, out, err };
}

describe('run-imports', () => {
  describe('runImports()', () => {
    it('says how many files it checked', async () => {
      const actual = await run("import './b';");

      expect(actual).toEqual({ status: 0, out: ['Checked the imports of 2 files.'], err: [] });
    });

    it('lists the problems and exits 1', async () => {
      const actual = await run('const = ;');

      expect(actual.status).toBe(1);
      expect(actual.out).toEqual([]);
      expect(actual.err).toEqual([expect.stringContaining('src/a.ts:1: ')]);
    });
  });
});
