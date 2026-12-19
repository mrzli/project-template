import { describe, expect, it } from 'bun:test';

import { buildLayers, readTemplate, withFolderFiles, withLayerFile } from '../src/template';
import { fileOf, layerOf, layersOf, manifestOf, textOf } from './layer-fixture';

const baseManifest = JSON.stringify(manifestOf({ starting: ['README.md'] }));

describe('template', () => {
  describe('buildLayers()', () => {
    it('builds each layer with its manifest and its files, without its sync.json', () => {
      const read = buildLayers(
        new Map([
          ['base/sync.json', fileOf(baseManifest)],
          ['base/README.md', fileOf('# x\n')],
        ]),
      );
      expect(read.kind).toBe('layers');
      if (read.kind !== 'layers') {
        return;
      }
      const layer = read.layers.get('base');
      expect(layer?.manifest.starting).toEqual(['README.md']);
      expect([...(layer?.files.keys() ?? [])]).toEqual(['README.md']);
    });

    it('reports an invalid manifest with its layer', () => {
      expect(buildLayers(new Map([['base/sync.json', fileOf('{')]]))).toEqual({
        kind: 'problems',
        problems: ['layers/base/sync.json is not valid JSON'],
      });
    });

    it('reports no layers, and the problems of the layers', () => {
      expect(buildLayers(new Map())).toEqual({
        kind: 'problems',
        problems: ['layers/ holds no layer'],
      });
      expect(buildLayers(new Map([['base/sync.json', fileOf(baseManifest)]]))).toEqual({
        kind: 'problems',
        problems: ['layers/base/README.md is in its sync.json but missing'],
      });
    });
  });

  describe('readTemplate()', () => {
    it('reads every file under layers/', async () => {
      const files: Readonly<Record<string, string>> = {
        '/repo/layers/base/sync.json': baseManifest,
        '/repo/layers/base/README.md': '# x\n',
      };
      const read = await readTemplate('/repo', {
        listFiles: (folder) =>
          Promise.resolve(
            Object.keys(files)
              .filter((path) => path.startsWith(`${folder}/`))
              .map((path) => path.slice(folder.length + 1)),
          ),
        readTemplateFile: (path) => {
          const text = files[path];
          return Promise.resolve(text === undefined ? undefined : fileOf(text));
        },
      });
      expect(read.kind === 'layers' ? [...read.layers.keys()] : read.problems).toEqual(['base']);
    });
  });

  describe('withFolderFiles() and withLayerFile()', () => {
    const layers = layersOf(
      layerOf(
        'tooling',
        { owned: { files: ['a.md'], folders: ['docs'] } },
        { 'a.md': 'a', 'docs/old.md': 'old' },
      ),
    );

    it('replaces the files of a folder of a layer', () => {
      const replaced = withFolderFiles(
        layers,
        'tooling',
        'docs',
        new Map([['new.md', fileOf('new')]]),
      );
      expect([...(replaced.get('tooling')?.files.keys() ?? [])]).toEqual(['a.md', 'docs/new.md']);
      expect([...(layers.get('tooling')?.files.keys() ?? [])]).toEqual(['a.md', 'docs/old.md']);
    });

    it('replaces one file of a layer', () => {
      const replaced = withLayerFile(layers, 'tooling', 'a.md', fileOf('b'));
      expect(textOf(replaced.get('tooling')?.files.get('a.md')?.bytes ?? new Uint8Array())).toBe(
        'b',
      );
    });

    it('leaves the layers when the layer is unknown', () => {
      expect(withLayerFile(layers, 'nope', 'a', fileOf('b'))).toBe(layers);
      expect(withFolderFiles(layers, 'nope', 'docs', new Map())).toBe(layers);
    });
  });
});
