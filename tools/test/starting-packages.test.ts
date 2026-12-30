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

const APP_FILES = {
  'apps/web/package.json': '{}\n',
  'apps/web/src/main.ts': 'export {};\n',
  'app.config.ts': 'export {};\n',
};

const LAYERS = layersOf(
  layerOf('base', { starting: ['README.md'] }, { 'README.md': '# {{name}}\n' }),
  layerOf('languages/rust', { starting: Object.keys(FILES) }, FILES),
  layerOf('workspaces/typescript', { starting: Object.keys(TYPESCRIPT_FILES) }, TYPESCRIPT_FILES),
  layerOf('apps/page', { starting: Object.keys(APP_FILES) }, APP_FILES),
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
        const actual = leftOutStartingFiles(LAYERS, STARTING, projectWith(input), []);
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
        const actual = leftOutStartingFiles(layers, starting, projectWith([manifest]), []);
        expect(actual.map(({ path }) => path)).toEqual(
          paths.filter((path) => /^(apps|libs)\//.test(path)),
        );
        expect(actual).not.toEqual([]);
      }
    });

    it('names the manifest that is the reason', () => {
      const actual = leftOutStartingFiles(LAYERS, STARTING, projectWith(['Cargo.toml']), []);
      expect(actual[0]).toEqual({ path: 'apps/cli/Cargo.toml', manifest: 'Cargo.toml' });
    });

    it('leaves out none when the Rust layer is not added', () => {
      const { starting } = combineLayers(LAYERS, ['base']);
      const actual = leftOutStartingFiles(LAYERS, starting, projectWith(['Cargo.toml']), []);
      expect(actual).toEqual([]);
    });

    describe('with an app', () => {
      const { starting } = combineLayers(LAYERS, ['languages/rust', 'apps/page']);
      const own = ['apps/api/package.json', 'apps/shop/package.json'];

      it('leaves out none of it in a project without an app', () => {
        expect(leftOutStartingFiles(LAYERS, starting, projectWith([]), [])).toEqual([]);
      });

      it('leaves out the app, and neither its other files nor the Rust program, naming an app of the project', () => {
        const actual = leftOutStartingFiles(LAYERS, starting, projectWith([]), own);
        expect(actual).toEqual([
          { path: 'apps/web/package.json', manifest: 'apps/api/package.json' },
          { path: 'apps/web/src/main.ts', manifest: 'apps/api/package.json' },
        ]);
      });

      it('does not count a file that the project has as left out', () => {
        const existing = projectWith(['apps/web/package.json']);
        const actual = leftOutStartingFiles(LAYERS, starting, existing, ['apps/web/package.json']);
        expect(actual.map(({ path }) => path)).toEqual(['apps/web/src/main.ts']);
      });

      for (const layer of ['apps/browser-plain', 'apps/browser-react']) {
        it(`leaves out all that the real layer ${layer} starts`, async () => {
          const path = new URL(`../../layers/${layer}/sync.json`, import.meta.url).pathname;
          const read = readLayerManifest(await Bun.file(path).text());
          const paths = read.kind === 'manifest' ? read.manifest.starting : [];
          const files = Object.fromEntries(paths.map((file) => [file, 'x']));
          const layers = layersOf(layerOf(layer, { starting: paths }, files));
          const real = combineLayers(layers, [layer]).starting;
          const actual = leftOutStartingFiles(layers, real, projectWith([]), own);
          expect(actual.map((file) => file.path)).toEqual([...paths]);
          expect(actual).not.toEqual([]);
        });
      }
    });
  });
});
