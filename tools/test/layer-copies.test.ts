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
    source: { layer: 'languages/typescript', path: 'docs/rules' },
    copy: { layer: 'tooling', path: 'tools/docs/rules' },
  },
];

const source = layerOf(
  'languages/typescript',
  { owned: { files: [], folders: ['docs/rules'] } },
  { 'docs/rules/a.md': 'a', 'docs/rules/b.md': 'b', 'docs/other.md': 'other' },
);

const fileCopies: readonly LayerCopy[] = [
  {
    source: { layer: 'languages/typescript', path: 'base.json' },
    copy: { layer: 'tooling', path: 'tools/base.json' },
  },
];

// A layer with a file to copy, and one whose path only starts the same way.
const fileSource = layerOf(
  'languages/typescript',
  { owned: { files: ['base.json', 'base.json.md'], folders: [] } },
  { 'base.json': 'base', 'base.json.md': 'other' },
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

    it('finds nothing to change when the copy of a file equals its source', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: ['tools/base.json', 'bin/dev'], folders: [] } },
        { 'tools/base.json': 'base', 'bin/dev': 'dev' },
      );
      expect(layerCopiesPlan(layersOf(fileSource, tooling), fileCopies).changes).toEqual([]);
    });

    it('reports a copy of a file that differs, and no other file', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: ['tools/base.json', 'tools/base.json.md'], folders: [] } },
        { 'tools/base.json': 'old', 'tools/base.json.md': 'its own' },
      );
      expect(layerCopiesPlan(layersOf(fileSource, tooling), fileCopies).changes).toEqual([
        { kind: 'update', path: 'layers/tooling/tools/base.json', parts: [] },
      ]);
    });

    it('reports a copy of a file that is missing', () => {
      expect(layerCopiesPlan(layersOf(fileSource), fileCopies).changes).toEqual([
        { kind: 'add', path: 'layers/tooling/tools/base.json', parts: [] },
      ]);
    });
  });

  describe('refreshedLayers()', () => {
    it('makes the copy of a file equal to its source and keeps the other files', () => {
      const tooling = layerOf(
        'tooling',
        { owned: { files: ['tools/base.json', 'tools/base.json.md'], folders: [] } },
        { 'tools/base.json': 'old', 'tools/base.json.md': 'its own' },
      );
      const layers = layersOf(fileSource, tooling);
      const refreshed = refreshedLayers(layers, fileCopies);
      expect(layerCopiesPlan(refreshed, fileCopies).changes).toEqual([]);
      expect(refreshed.get('tooling')?.files.get('tools/base.json')).toEqual(
        fileSource.files.get('base.json'),
      );
      expect(refreshed.get('tooling')?.files.get('tools/base.json.md')).toEqual(
        tooling.files.get('tools/base.json.md'),
      );
    });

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
        "Refresh the layers' copies of other layers' files from their sources\n\nupdated layers/tooling/x.md",
      );
    });
  });
});
