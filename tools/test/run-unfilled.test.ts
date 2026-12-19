import { describe, expect, it } from 'bun:test';

import { runUnfilled } from '../src/run-unfilled';
import { COMMIT, LAYER_FILES, worldOf } from './world-fixture';

function marker(layers: readonly string[]): string {
  return JSON.stringify({ commit: COMMIT, layers });
}

const PROJECT_FILES = {
  ...LAYER_FILES,
  '/work/app/.project-template.json': marker(['base', 'tooling']),
};

describe('run-unfilled', () => {
  describe('runUnfilled()', () => {
    it('lists the marks left in the starting files of the marker layers, with file and line, and exits 1', async () => {
      const world = worldOf({
        files: {
          ...PROJECT_FILES,
          '/work/app/README.md': '# app\n\n<!-- fill: what it does -->\n',
          '/work/app/tools/package.json': '<!-- fill: not searched, it is JSON -->',
          '/work/app/other.md': '<!-- fill: not a starting file -->',
        },
      });
      expect(await runUnfilled('/repo', '/work', 'app', world.effects)).toBe(1);
      expect(world.shown).toEqual([
        'out: README.md:3: <!-- fill: what it does -->',
        'err: 1 fill mark is left',
      ]);
    });

    it('exits 0 when no mark is left, and skips a starting file the project lacks', async () => {
      const world = worldOf({ files: { ...PROJECT_FILES, '/work/app/README.md': '# app\n' } });
      expect(await runUnfilled('/repo', '/work', 'app', world.effects)).toBe(0);
      expect(world.shown).toEqual(['out: No fill marks are left.']);
    });

    it('searches only the starting files of the layers that the marker lists', async () => {
      const world = worldOf({
        files: {
          ...LAYER_FILES,
          '/work/app/.project-template.json': marker(['tooling']),
          '/work/app/README.md': '<!-- fill: x -->',
        },
      });
      expect(await runUnfilled('/repo', '/work', 'app', world.effects)).toBe(0);
    });

    it('fails on a missing, invalid or unknown marker', async () => {
      const missing = worldOf();
      expect(await runUnfilled('/repo', '/work', 'app', missing.effects)).toBe(1);
      expect(missing.shown[0]).toContain('has no .project-template.json');

      const invalid = worldOf({
        files: { ...LAYER_FILES, '/work/app/.project-template.json': 'x' },
      });
      expect(await runUnfilled('/repo', '/work', 'app', invalid.effects)).toBe(1);
      expect(invalid.shown[0]).toContain('not a valid marker file');

      const unknown = worldOf({
        files: { ...LAYER_FILES, '/work/app/.project-template.json': marker(['nope']) },
      });
      expect(await runUnfilled('/repo', '/work', 'app', unknown.effects)).toBe(1);
      expect(unknown.shown[0]).toContain('nope');
    });
  });
});
