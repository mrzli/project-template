import { describe, expect, it } from 'bun:test';

import { fetchText } from '../src/effects';

// Calls use with the address of a server on this machine that answers with the
// response, and stops the server afterward.
async function withServer(
  response: () => Response,
  use: (url: string) => Promise<void>,
): Promise<void> {
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: response });
  try {
    await use(server.url.href);
  } finally {
    await server.stop(true);
  }
}

describe('effects', () => {
  describe('fetchText()', () => {
    it('gives the text of a successful answer', async () => {
      await withServer(
        () => new Response('a\nb\n'),
        async (url) => {
          const actual = await fetchText(url);
          expect(actual).toEqual({ kind: 'text', text: 'a\nb\n' });
        },
      );
    });

    it('gives a problem with the status of another answer', async () => {
      await withServer(
        () => new Response('no', { status: 404 }),
        async (url) => {
          const actual = await fetchText(url);
          expect(actual).toEqual({ kind: 'problem', message: `${url} answered with status 404` });
        },
      );
    });

    it('gives a problem when nothing answers', async () => {
      let stopped = '';
      await withServer(
        () => new Response(''),
        (url) => {
          stopped = url;
          return Promise.resolve();
        },
      );
      const actual = await fetchText(stopped);
      expect(actual.kind === 'problem' ? actual.message : '').toStartWith(
        `Could not fetch ${stopped}: `,
      );
    });
  });
});
