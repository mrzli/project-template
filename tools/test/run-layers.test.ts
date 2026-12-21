import { describe, expect, it } from 'bun:test';

import { runLayers } from '../src/run-layers';
import { worldOf } from './world-fixture';

describe('run-layers', () => {
  describe('runLayers()', () => {
    it("lists each layer's path, description, requirements and starting files, sorted by path", async () => {
      const world = worldOf();
      expect(await runLayers('/repo', world.effects)).toBe(0);
      expect(world.shown).toEqual([
        'out: base',
        'out:   Every project.',
        'out:   requires: none',
        'out:   starting files: README.md',
        'out: languages/rust',
        'out:   Rust.',
        'out:   requires: base, tooling',
        'out:   starting files: Cargo.toml, apps/cli/Cargo.toml, apps/cli/src/main.rs',
        'out: tooling',
        'out:   bin/dev.',
        'out:   requires: base',
        'out:   starting files: tools/package.json',
      ]);
    });

    it('fails with the problems when the template has no layers', async () => {
      const world = worldOf({ files: {} });
      expect(await runLayers('/repo', world.effects)).toBe(1);
      expect(world.shown).toEqual(['err: layers/ holds no layer']);
    });
  });
});
