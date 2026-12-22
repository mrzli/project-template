import { describe, expect, it } from 'bun:test';

import { runVerifyLayers } from '../src/run-verify-layers';
import { LAYER_FILES, worldOf } from './world-fixture';

const PLACES = { repositoryFolder: '/repo', ownerFolder: '/owner', bun: '/runtime/bun' } as const;

const PROJECT = '/repo/.scratch/temp/layers-check/owner/project';

describe('run-verify-layers', () => {
  describe('runVerifyLayers()', () => {
    it('verifies a project of every layer under layers/', async () => {
      const world = worldOf();
      const actual = await runVerifyLayers(PLACES, world.effects);
      expect(actual).toBe(0);
      expect(world.shown[0]).toBe('out: == the layers base, languages/rust, tooling');
      expect(world.done).toContain(
        `write ${PROJECT}/rustfmt.toml 755: ${LAYER_FILES['/repo/layers/languages/rust/rustfmt.toml'] ?? ''}`,
      );
      expect(world.done).toContain(`run ${PROJECT}: ${PROJECT}/bin/dev verify`);
    });

    it("exits with the status of the project's verify", async () => {
      const world = worldOf({
        ends: { "the template's verify": { status: 101, problem: 'exit status 101' } },
      });
      const actual = await runVerifyLayers(PLACES, world.effects);
      expect(actual).toBe(101);
    });

    it('reports an unsound layer and makes no project', async () => {
      const world = worldOf({ files: { ...LAYER_FILES, '/repo/layers/base/stray.md': 'stray' } });
      const actual = await runVerifyLayers(PLACES, world.effects);
      expect(actual).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual(['err: layers/base/stray.md is not in its sync.json']);
    });
  });
});
