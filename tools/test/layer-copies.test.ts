import { describe, expect, it } from 'bun:test';

import {
  type LayerCopy,
  layerCopiesCommitMessage,
  layerCopiesPlan,
  refreshedLayers,
} from '../src/layer-copies';
import { layerOf, layersOf } from './layer-fixture';

const copies: readonly LayerCopy[] = [
  {
    source: { layer: 'languages/typescript', folder: 'docs/rules' },
    copy: { layer: 'tooling', folder: 'tools/docs/rules' },
  },
];

const source = layerOf(
  'languages/typescript',
  { owned: { files: [], folders: ['docs/rules'] } },
  { 'docs/rules/a.md': 'a', 'docs/rules/b.md': 'b', 'docs/other.md': 'other' },
);

describe('layer-copies', () => {
  describe('layerCopiesPlan()', () => {
    it('finds nothing to change when the copy equals its source', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: [], folders: ['tools/docs/rules'] } },
        { 'tools/docs/rules/a.md': 'a', 'tools/docs/rules/b.md': 'b', 'bin/dev': 'dev' },
      );
      expect(layerCopiesPlan(layersOf(source, tooling), copies).changes).toEqual([]);
    });

    it('reports the files of the copy that are missing, differ or are extra', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: [], folders: ['tools/docs/rules'] } },
        { 'tools/docs/rules/a.md': 'old', 'tools/docs/rules/c.md': 'c' },
      );
      expect(layerCopiesPlan(layersOf(source, tooling), copies).changes).toEqual([
        { kind: 'update', path: 'layers/tooling/tools/docs/rules/a.md', parts: [] },
        { kind: 'add', path: 'layers/tooling/tools/docs/rules/b.md', parts: [] },
        { kind: 'remove', path: 'layers/tooling/tools/docs/rules/c.md', parts: [] },
      ]);
    });

    it('takes a layer that the template lacks as one without files', () => {
      expect(layerCopiesPlan(layersOf(source), copies).changes).toEqual([
        { kind: 'add', path: 'layers/tooling/tools/docs/rules/a.md', parts: [] },
        { kind: 'add', path: 'layers/tooling/tools/docs/rules/b.md', parts: [] },
      ]);
    });
  });

  describe('refreshedLayers()', () => {
    it('makes the copy equal to its source and keeps the other files of the layer', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: [], folders: ['tools/docs/rules'] } },
        { 'tools/docs/rules/a.md': 'old', 'tools/docs/rules/c.md': 'c', 'bin/dev': 'dev' },
      );
      const layers = layersOf(source, tooling);
      const refreshed = refreshedLayers(layers, copies);
      expect(layerCopiesPlan(refreshed, copies).changes).toEqual([]);
      expect([...(refreshed.get('tooling')?.files.keys() ?? [])].toSorted()).toEqual([
        'bin/dev',
        'tools/docs/rules/a.md',
        'tools/docs/rules/b.md',
      ]);
      expect(layerCopiesPlan(layers, copies).changes).toHaveLength(3);
    });

    it('leaves a layer that the template lacks missing', () => {
      expect(refreshedLayers(layersOf(source), copies).has('tooling')).toBe(false);
    });
  });

  describe('layerCopiesCommitMessage()', () => {
    it('names the changed files', () => {
      expect(
        layerCopiesCommitMessage([{ kind: 'update', path: 'layers/tooling/x.md', parts: [] }]),
      ).toBe(
        "Refresh the layers' copies of other layers' folders from their sources\n\nupdated layers/tooling/x.md",
      );
    });
  });
});
