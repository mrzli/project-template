// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'vitest';

import { configOnPort, parsePort } from '../../src/config';

describe('config', () => {
  describe('parsePort()', () => {
    it('reads a port', () => {
      const actual = parsePort('4173');
      expect(actual).toBe(4173);
    });

    describe('throws', () => {
      interface InvalidExample {
        readonly description: string;
        readonly input: string | undefined;
        readonly expected: string;
      }
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        { description: 'no value', input: undefined, expected: 'nothing' },
        { description: 'a text', input: 'web', expected: 'web' },
        { description: 'zero', input: '0', expected: '0' },
        { description: 'a number above the ports', input: '65536', expected: '65536' },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const call = () => {
            parsePort(input);
          };
          const message = `'PAGE_TEST_PORT' must be a port, got ${expected}. Run the page tests with: bun tools/src/browser/main.ts page-tests`;
          expect(call).toThrow(new Error(message));
        });
      }
    });
  });

  describe('configOnPort()', () => {
    it('serves a build on the port, which the tests open', () => {
      const actual = configOnPort(4173);
      expect(actual.use?.baseURL).toBe('http://127.0.0.1:4173/');
      expect(actual.webServer).toMatchObject({
        command:
          'node_modules/.bin/vite build && node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort',
        wait: { stdout: /127.0.0.1.*4173/ },
      });
    });
  });
});
