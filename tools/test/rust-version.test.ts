import { describe, expect, it } from 'bun:test';

import { rustChange, type RustSources, withRustVersion } from '../src/rust-version';

function epochMs(time: string): number {
  return Temporal.Instant.from(time).epochMilliseconds;
}

const HEADER = '# The template owns this file.\n[toolchain]\n';

function toolchain(version: string): string {
  return `${HEADER}channel = "${version}"\nprofile = "minimal"\n`;
}

function release(day: string, version: string): string {
  return `static.rust-lang.org/dist/${day}/channel-rust-${version}.toml`;
}

// Pinned to 1.90.0, with a minimum release age of three days.
const SOURCES: RustSources = {
  toolchain: toolchain('1.90.0'),
  bunfig: '[install]\nminimumReleaseAge = 259200 # 3 days in seconds\n',
  manifests: [release('2026-01-01', '1.90.0'), release('2026-02-10', '1.91.0'), ''].join('\n'),
  now: epochMs('2026-03-01T00:00:00Z'),
};

describe('rust-version', () => {
  describe('rustChange()', () => {
    describe('valid', () => {
      interface Example {
        readonly description: string;
        readonly input: Partial<RustSources>;
        readonly expected: string | undefined;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'moves to a newer release', input: {}, expected: '1.91.0' },
        {
          description: 'waits until the release age has passed since the end of the release day',
          input: { now: epochMs('2026-02-13T23:59:59Z') },
          expected: undefined,
        },
        {
          description: 'takes a release whose age has just passed',
          input: { now: epochMs('2026-02-14T00:00:00Z') },
          expected: '1.91.0',
        },
        {
          description: 'takes an older release while the newest is too young',
          input: {
            manifests: [
              release('2026-02-10', '1.91.0'),
              release('2026-02-20', '1.91.1'),
              release('2026-02-28', '1.92.0'),
            ].join('\n'),
          },
          expected: '1.91.1',
        },
        {
          description: 'compares the parts of versions as numbers',
          input: {
            toolchain: toolchain('1.99.1'),
            manifests: [release('2026-02-01', '1.100.0'), release('2026-02-01', '1.99.1')].join(
              '\n',
            ),
          },
          expected: '1.100.0',
        },
        {
          description: 'never moves down',
          input: { toolchain: toolchain('1.92.0') },
          expected: undefined,
        },
        {
          description: 'leaves out other channels and short versions',
          input: {
            manifests: [
              release('2026-01-01', '1.90.0'),
              release('2026-02-01', '1.92.0-beta.1'),
              release('2026-02-01', '1.92'),
              release('2026-02-01', 'stable'),
              release('2026-02-01', 'nightly'),
            ].join('\n'),
          },
          expected: undefined,
        },
        {
          description: 'leaves out a release on a day that does not exist',
          input: {
            manifests: [release('2026-01-01', '1.90.0'), release('2026-02-30', '1.91.0')].join(
              '\n',
            ),
            now: epochMs('2026-04-01T00:00:00Z'),
          },
          expected: undefined,
        },
        {
          description: 'counts a release published again from its later day',
          input: {
            manifests: [release('2026-02-27', '1.91.0'), release('2026-02-01', '1.91.0')].join(
              '\n',
            ),
          },
          expected: undefined,
        },
      ];
      for (const { description, input, expected } of EXAMPLES) {
        it(description, () => {
          const actual = rustChange({ ...SOURCES, ...input });
          expect(actual.kind === 'change' ? actual.change?.to : actual).toBe(expected);
        });
      }

      it('names the pin and both versions', () => {
        const actual = rustChange(SOURCES);
        expect(actual).toEqual({
          kind: 'change',
          change: { name: 'Rust', from: '1.90.0', to: '1.91.0' },
        });
      });
    });

    describe('invalid', () => {
      interface InvalidExample {
        readonly description: string;
        readonly input: Partial<RustSources>;
        readonly expected: string;
      }
      const toolchainProblem =
        'The Rust layer\'s rust-toolchain.toml must have one line such as channel = "1.90.0".';
      const bunfigProblem =
        "The tooling layer's bunfig.toml must set install.minimumReleaseAge to a number of seconds.";
      const INVALID_EXAMPLES: readonly InvalidExample[] = [
        {
          description: 'a channel that is no version',
          input: { toolchain: toolchain('stable') },
          expected: toolchainProblem,
        },
        {
          description: 'two channel lines',
          input: { toolchain: toolchain('1.90.0') + toolchain('1.90.0') },
          expected: toolchainProblem,
        },
        {
          description: 'no release age',
          input: { bunfig: '[install]\nexact = true\n' },
          expected: bunfigProblem,
        },
        {
          description: 'a bunfig that is no TOML',
          input: { bunfig: '[install' },
          expected: bunfigProblem,
        },
        {
          description: 'a list without a release',
          input: { manifests: '<html></html>' },
          expected:
            'https://static.rust-lang.org/manifests.txt lists no Rust release in the documented form.',
        },
      ];
      for (const { description, input, expected } of INVALID_EXAMPLES) {
        it(`reports ${description}`, () => {
          const actual = rustChange({ ...SOURCES, ...input });
          expect(actual).toEqual({ kind: 'problem', message: expected });
        });
      }
    });
  });

  describe('withRustVersion()', () => {
    it('replaces the version and keeps the rest', () => {
      const actual = withRustVersion(toolchain('1.90.0'), '1.91.0');
      expect(actual).toBe(toolchain('1.91.0'));
    });
  });
});
