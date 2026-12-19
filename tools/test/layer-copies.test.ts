import { describe, expect, it } from 'bun:test';

import { type LayerCopy, layerCopiesCommitMessage, layerCopiesPlan } from '../src/layer-copies';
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
