// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { runStoppable } from '../../src/browser/run-stoppable';

const ENVIRONMENT = { PATH: '/usr/bin:/bin' };

function stepOf(program: string, ...words: readonly string[]) {
  return { name: 'the server', cwd: '/', argv: [program, ...words] } as const;
}

describe('run-stoppable', () => {
  describe('runStoppable()', () => {
    it('passes a stop signal on to the running program, and waits for its end', async () => {
      const events = new EventEmitter();
      // The program says that it runs by making a file.
      const folder = await mkdtemp(join(tmpdir(), 'run-stoppable-'));
      const run = runStoppable(
        stepOf('sh', '-c', `touch '${folder}/runs'; exec sleep 600`),
        ENVIRONMENT,
        events,
      );
      while (!(await Bun.file(`${folder}/runs`).exists())) {
        await Bun.sleep(5);
      }
      events.emit('SIGTERM');
      const actual = await run;
      await rm(folder, { recursive: true });
      expect(actual).toEqual({ kind: 'ended', exitCode: 143, problem: 'ended by SIGTERM' });
      expect(events.eventNames()).toEqual([]);
    });

    it('stops the program for a signal that comes before it runs', async () => {
      const events = new EventEmitter();
      const run = runStoppable(stepOf('sleep', '600'), ENVIRONMENT, events);
      // Before the first await in runStoppable gives control back.
      events.emit('SIGTERM');
      expect(await run).toEqual({ kind: 'ended', exitCode: 143, problem: 'ended by SIGTERM' });
    });

    it('gives the exit code of a program that ends by itself', async () => {
      const actual = await runStoppable(
        stepOf('sh', '-c', 'exit 3'),
        ENVIRONMENT,
        new EventEmitter(),
      );
      expect(actual).toEqual({ kind: 'ended', exitCode: 3, problem: 'exit status 3' });
    });

    it('says that a missing program could not start', async () => {
      const actual = await runStoppable(stepOf('no-such-program'), ENVIRONMENT, new EventEmitter());
      expect(actual.kind).toBe('not-started');
      expect(actual.problem).toBe(
        'could not start no-such-program for the server: no-such-program was not found or is not executable',
      );
    });
  });
});
