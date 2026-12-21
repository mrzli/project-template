import { describe, expect, it } from 'bun:test';

import { cargoNameProblems } from '../src/cargo-name';

const LAYERS = ['base', 'tooling', 'languages/rust'];

describe('cargo-name', () => {
  describe('cargoNameProblems()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly input: string;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'accepts hyphens, underscores and digits inside', input: 'my-app_2' },
        { description: 'accepts a name that only contains a keyword', input: 'async-fn' },
        { description: 'accepts a weak keyword, which is an identifier', input: 'union' },
        { description: 'accepts gen, a keyword that Cargo accepts', input: 'gen' },
      ];
      for (const { description, input } of EXAMPLES) {
        it(description, () => {
          const actual = cargoNameProblems(LAYERS, input);
          expect(actual).toEqual([]);
        });
      }

      it('accepts every name without the Rust layer', () => {
        const actual = cargoNameProblems(['base', 'tooling'], '1.fn');
        expect(actual).toEqual([]);
      });
    });

    describe('invalid', () => {
      interface InvalidExample {
        readonly description: string;
        readonly input: string;
        readonly expected: readonly string[];
      }
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        { description: 'a dot', input: 'my.app', expected: ['it has a dot'] },
        {
          description: 'a digit at the start',
          input: '3d-app',
          expected: ['it starts with a digit'],
        },
        {
          description: 'both at once',
          input: '3d.app',
          expected: ['it has a dot', 'it starts with a digit'],
        },
        { description: 'a strict keyword', input: 'match', expected: ['it is a Rust keyword'] },
        {
          description: 'a reserved keyword',
          input: 'abstract',
          expected: ['it is a Rust keyword'],
        },
        {
          description: 'a build folder of Cargo',
          input: 'build',
          expected: ["it is one of Cargo's build folders"],
        },
        {
          description: 'the test library',
          input: 'test',
          expected: ["it is the name of Rust's test library"],
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(`refuses ${description}`, () => {
          const actual = cargoNameProblems(LAYERS, input);
          expect(actual).toEqual(
            expected.map(
              (reason) =>
                `The project's folder name cannot name a Cargo package, which the layer languages/rust needs, because ${reason}: ${input}`,
            ),
          );
        });
      }
    });
  });
});
