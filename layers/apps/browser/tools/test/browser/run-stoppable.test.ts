// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';
import { EventEmitter } from 'node:events';

import { runStoppable } from '../../src/browser/run-stoppable';

const ENVIRONMENT = { PATH: '/usr/bin:/bin' };

function stepOf(program: string, ...words: readonly string[]) {
  return { name: 'the server', cwd: '/', argv: [program, ...words] } as const;
}

describe('run-stoppable', () => {
  describe('runStoppable()', () => {
    it('passes a stop signal on to the program, and waits for its end', async () => {
      const events = new EventEmitter();
      const listening = Promise.withResolvers<void>();
      const run = runStoppable(stepOf('sleep', '600'), ENVIRONMENT, {
        on: (signal, listener) => {
          events.on(signal, listener);
          if (signal === 'SIGTERM') {
            listening.resolve();
          }
        },
        off: (signal, listener) => events.off(signal, listener),
      });
      await listening.promise;
      events.emit('SIGTERM');
      expect(await run).toEqual({ kind: 'ended', exitCode: 143, problem: 'ended by SIGTERM' });
      expect(events.eventNames()).toEqual([]);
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
