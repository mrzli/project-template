// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { freePort, isPortTaken } from '../../src/browser/free-port';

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

  describe('isPortTaken()', () => {
    it('says that a port is taken when a program listens on it', async () => {
      const server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch: () => new Response('here'),
      });
      expect(await isPortTaken(server.port)).toBe(true);
      await server.stop();
    });

    it('says that a port is free when no program listens on it', async () => {
      const port = await freePort();
      expect(await isPortTaken(port)).toBe(false);
    });

    it('fails for a value that is no port', async () => {
      await expect(isPortTaken(70000)).rejects.toThrow();
    });
  });
});
