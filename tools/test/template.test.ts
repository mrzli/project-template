import { describe, expect, it } from 'bun:test';

import { buildLayers, readTemplate, withLayerText } from '../src/template';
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

  describe('withLayerText()', () => {
    const layers = layersOf(
      layerOf(
        'tooling',
        { owned: { files: ['a.md'], folders: ['docs'] } },
        { 'a.md': 'a', 'docs/old.md': 'old' },
      ),
    );

    it('replaces the text of one file of a layer', () => {
      const replaced = withLayerText(layers, 'tooling', 'a.md', 'b');
      expect(textOf(replaced.get('tooling')?.files.get('a.md')?.bytes ?? new Uint8Array())).toBe(
        'b',
      );
    });

    it('leaves the layers when the layer or the file is unknown', () => {
      expect(withLayerText(layers, 'nope', 'a.md', 'b')).toBe(layers);
      expect(withLayerText(layers, 'tooling', 'nope.md', 'b')).toBe(layers);
    });
  });
});
