// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { bunVersionProblemOrUndefined } from '../../src/bootstrap/bun-version';

describe('bun-version', () => {
  describe('bunVersionProblemOrUndefined()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly input: string;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'accepts the minimum version', input: '1.5.0' },
        { description: 'accepts a newer patch version', input: '1.5.1' },
        { description: 'accepts a newer minor version with two digits', input: '1.10.0' },
        { description: 'accepts a newer major version', input: '2.0.0' },
      ];
      for (const { description, input } of EXAMPLES) {
        it(description, () => {
          const actual = bunVersionProblemOrUndefined(input);
          expect(actual).toBeUndefined();
        });
      }
    });

    describe('invalid', () => {
      interface InvalidExample {
        readonly description: string;
        readonly input: string;
        readonly expected: string;
      }
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'refuses an older minor version',
          input: '1.4.9',
          expected:
            "Bun must be version 1.5.0 or newer, got 1.4.9. Update it with the tool that installed it, such as 'bun upgrade' or mise.",
        },
        {
          description: 'refuses an older major version',
          input: '0.9.0',
          expected:
            "Bun must be version 1.5.0 or newer, got 0.9.0. Update it with the tool that installed it, such as 'bun upgrade' or mise.",
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(description, () => {
          const actual = bunVersionProblemOrUndefined(input);
          expect(actual).toBe(expected);
        });
      }
    });
  });
});
