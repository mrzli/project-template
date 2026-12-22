import { describe, expect, it } from 'bun:test';

import type { TemplateFile } from '../src/files';
import { combineLayers, readLayerManifest } from '../src/layers';
import { leftOutStartingFiles } from '../src/starting-packages';
import { fileOf, layerOf, layersOf } from './layer-fixture';

const FILES = {
  'Cargo.toml': '[workspace]\n',
  'apps/cli/Cargo.toml': 'name = "{{name}}"\n',
  'apps/cli/src/main.rs': 'fn main() {}\n',
};

const TYPESCRIPT_FILES = {
  'package.json': '{}\n',
  'tsconfig.json': '{}\n',
  'libs/greeting/package.json': '{}\n',
  'libs/greeting/src/index.ts': 'export {};\n',
};

const LAYERS = layersOf(
  layerOf('base', { starting: ['README.md'] }, { 'README.md': '# {{name}}\n' }),
  layerOf('languages/rust', { starting: Object.keys(FILES) }, FILES),
  layerOf('workspaces/typescript', { starting: Object.keys(TYPESCRIPT_FILES) }, TYPESCRIPT_FILES),
);
const STARTING = combineLayers(LAYERS, [
  'base',
  'languages/rust',
  'workspaces/typescript',
]).starting;

function projectWith(paths: readonly string[]): ReadonlyMap<string, TemplateFile> {
  return new Map(paths.map((path) => [path, fileOf('own\n')]));
}

describe('starting-packages', () => {
  describe('leftOutStartingFiles()', () => {
    interface Example {
      readonly description: string;
      readonly input: readonly string[];
      readonly expected: readonly string[];
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'leaves out none in a project without a workspace', input: [], expected: [] },
      {
        description: 'leaves out the program, and no other file, with a root Cargo.toml',
        input: ['Cargo.toml'],
        expected: ['apps/cli/Cargo.toml', 'apps/cli/src/main.rs'],
      },
      {
        description: 'leaves out the TypeScript package, and no other file, with a package.json',
        input: ['package.json'],
        expected: ['libs/greeting/package.json', 'libs/greeting/src/index.ts'],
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
        expect(actual.map(({ path }) => path)).toEqual([...expected]);
      });
    }

    it('leaves out what the real layers start', async () => {
      const root = new URL('../../', import.meta.url).pathname;
      for (const [layer, manifest] of [
        ['languages/rust', 'Cargo.toml'],
        ['workspaces/typescript', 'package.json'],
      ] as const) {
        const read = readLayerManifest(await Bun.file(`${root}layers/${layer}/sync.json`).text());
        const paths = read.kind === 'manifest' ? read.manifest.starting : [];
        const files = Object.fromEntries(paths.map((path) => [path, 'x']));
        const layers = layersOf(layerOf(layer, { starting: paths }, files));
        const { starting } = combineLayers(layers, [layer]);
        const actual = leftOutStartingFiles(layers, starting, projectWith([manifest]));
        expect(actual.map(({ path }) => path)).toEqual(
          paths.filter((path) => /^(apps|libs)\//.test(path)),
        );
        expect(actual).not.toEqual([]);
      }
    });

    it('names the manifest that is the reason', () => {
      const actual = leftOutStartingFiles(LAYERS, STARTING, projectWith(['Cargo.toml']));
      expect(actual[0]).toEqual({ path: 'apps/cli/Cargo.toml', manifest: 'Cargo.toml' });
    });

    it('leaves out none when the Rust layer is not added', () => {
      const { starting } = combineLayers(LAYERS, ['base']);
      const actual = leftOutStartingFiles(LAYERS, starting, projectWith(['Cargo.toml']));
      expect(actual).toEqual([]);
    });
  });
});
