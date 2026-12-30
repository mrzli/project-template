// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import { bunVersionProblemOrUndefined, minimumBunVersion } from '../../src/bootstrap/bun-version';

describe('bun-version', () => {
  describe('bunVersionProblemOrUndefined()', () => {
    for (const version of [minimumBunVersion, '1.4.1', '1.10.0', '2.0.0']) {
      it(`accepts ${version}`, () => {
        expect(bunVersionProblemOrUndefined(version)).toBeUndefined();
      });
    }

    for (const version of ['1.3.14', '0.9.0']) {
      it(`refuses ${version}, and names it and the version needed`, () => {
        const problem = bunVersionProblemOrUndefined(version);
        expect(problem).toContain(`must be version ${minimumBunVersion} or newer, got ${version}.`);
      });
    }
  });
});
