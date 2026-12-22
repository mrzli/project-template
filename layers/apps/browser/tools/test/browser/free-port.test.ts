// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { freePort } from '../../src/browser/free-port';

describe('free-port', () => {
  describe('freePort()', () => {
    it('gives a port that a program can then listen on', async () => {
      const port = await freePort();
      const server = Bun.serve({ hostname: '127.0.0.1', port, fetch: () => new Response('here') });
      const answer = await fetch(`http://127.0.0.1:${port}/`);
      expect(await answer.text()).toBe('here');
      await server.stop();
    });
  });
});
