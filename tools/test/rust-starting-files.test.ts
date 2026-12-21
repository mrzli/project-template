import { describe, expect, it } from 'bun:test';

import type { TemplateFile } from '../src/files';
import { combineLayers } from '../src/layers';
import { leftOutStartingFiles, takesCargoName } from '../src/rust-starting-files';
import { fileOf, layerOf, layersOf } from './layer-fixture';

const FILES = {
  'Cargo.toml': '[workspace]\n',
  'apps/cli/Cargo.toml': 'name = "{{name}}"\n',
  'apps/cli/src/main.rs': 'fn main() {}\n',
};

const LAYERS = layersOf(
  layerOf('base', { starting: ['README.md'] }, { 'README.md': '# {{name}}\n' }),
  layerOf('languages/rust', { starting: Object.keys(FILES) }, FILES),
);
const STARTING = combineLayers(LAYERS, ['base', 'languages/rust']).starting;

function projectWith(paths: readonly string[]): ReadonlyMap<string, TemplateFile> {
  return new Map(paths.map((path) => [path, fileOf('own\n')]));
}

describe('rust-starting-files', () => {
  describe('leftOutStartingFiles()', () => {
    interface Example {
      readonly description: string;
      readonly input: readonly string[];
      readonly expected: readonly string[];
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'leaves out none in a project without Rust', input: [], expected: [] },
      {
        description: 'leaves out the program, and no other file, with a root Cargo.toml',
        input: ['Cargo.toml'],
        expected: ['apps/cli/Cargo.toml', 'apps/cli/src/main.rs'],
      },
      {
        description: 'does not count a file that the project has as left out',
        input: ['Cargo.toml', 'apps/cli/Cargo.toml'],
        expected: ['apps/cli/src/main.rs'],
      },
      {
        description: 'leaves out none for a Cargo.toml below the root',
        input: ['apps/cli/Cargo.toml'],
        expected: [],
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const actual = leftOutStartingFiles(LAYERS, STARTING, projectWith(input));
        expect(actual).toEqual([...expected]);
      });
    }

    it('leaves out none when the Rust layer is not added', () => {
      const { starting } = combineLayers(LAYERS, ['base']);
      const actual = leftOutStartingFiles(LAYERS, starting, projectWith(['Cargo.toml']));
      expect(actual).toEqual([]);
    });
  });

  describe('takesCargoName()', () => {
    it('is true when a Cargo.toml with the name is to be written', () => {
      const actual = takesCargoName(STARTING, projectWith(['Cargo.toml']));
      expect(actual).toBe(true);
    });

    it('is false when the project has that Cargo.toml', () => {
      const actual = takesCargoName(STARTING, projectWith(['apps/cli/Cargo.toml']));
      expect(actual).toBe(false);
    });

    it('is false when only files other than a Cargo.toml take the name', () => {
      const { starting } = combineLayers(LAYERS, ['base']);
      const actual = takesCargoName(starting, new Map());
      expect(actual).toBe(false);
    });
  });
});
