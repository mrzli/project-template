import { describe, expect, it } from 'bun:test';

import {
  isRegistrySpec,
  layerPackages,
  layerVersions,
  versionProblems,
  withVersions,
} from '../src/layer-versions';
import { layerOf, layersOf } from './layer-fixture';

const TOOLING = layerOf(
  'tooling',
  {},
  {
    'tools/package.json': JSON.stringify({
      dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
      devDependencies: { oxlint: '1.0.0', typescript: '7.0.0' },
    }),
    'README.md': '# x',
  },
);

function workspaceWith(manifest: unknown) {
  return layerOf('workspace', {}, { 'package.json': JSON.stringify(manifest) });
}

const WORKSPACE = workspaceWith({
  catalog: { vitest: '5.0.0' },
  devDependencies: { oxlint: '1.0.0', vitest: 'catalog:' },
});

describe('layer-versions', () => {
  describe('isRegistrySpec()', () => {
    it('accepts versions and ranges, not links, catalogs or tags', () => {
      for (const spec of ['1.2.3', '^1.2', '1.0.0-beta.1']) {
        expect(isRegistrySpec(spec)).toBe(true);
      }
      for (const spec of ['link:../x', 'catalog:', 'workspace:*', 'latest']) {
        expect(isRegistrySpec(spec)).toBe(false);
      }
    });
  });

  describe('layerPackages()', () => {
    it('lists each package.json with its layer and its path in a project', () => {
      const actual = layerPackages(layersOf(TOOLING, WORKSPACE));
      expect(actual.map(({ layer, path }) => [layer, path])).toEqual([
        ['tooling', 'tools/package.json'],
        ['workspace', 'package.json'],
      ]);
    });
  });

  describe('layerVersions()', () => {
    it('gives the registry version of each package once, also from a catalog', () => {
      expect(layerVersions(layersOf(TOOLING, WORKSPACE))).toEqual({
        oxlint: '1.0.0',
        typescript: '7.0.0',
        vitest: '5.0.0',
      });
    });
  });

  describe('versionProblems()', () => {
    it('finds none when the layers agree', () => {
      expect(versionProblems(layersOf(TOOLING, WORKSPACE))).toEqual([]);
    });

    it('names a package with two versions and where each is', () => {
      const other = workspaceWith({ catalog: { oxlint: '1.1.0' } });
      expect(versionProblems(layersOf(TOOLING, other))).toEqual([
        'The layers pin different versions of oxlint: 1.0.0 in layers/tooling/tools/package.json (devDependencies), 1.1.0 in layers/workspace/package.json (catalog)',
      ]);
    });

    it('reports a package.json that cannot be read', () => {
      interface Example {
        readonly description: string;
        readonly input: string;
        readonly expected: string;
      }
      const EXAMPLES: readonly Example[] = [
        { description: 'no JSON', input: '[', expected: 'is not valid JSON' },
        { description: 'no object', input: '[]', expected: 'is not a JSON object' },
        {
          description: 'a list of versions',
          input: '{"catalog":[]}',
          expected: 'has a catalog that is not an object',
        },
        {
          description: 'a catalog below workspaces',
          input: '{"workspaces":{"packages":["a"],"catalog":{"b":"1.0.0"}}}',
          expected:
            'has a catalog that is not the top-level catalog, the only one the template reads',
        },
        {
          description: 'named catalogs',
          input: '{"catalogs":{"c":{"b":"1.0.0"}}}',
          expected:
            'has a catalog that is not the top-level catalog, the only one the template reads',
        },
        {
          description: 'a version that is no text',
          input: '{"devDependencies":{"a":1}}',
          expected: 'has a devDependencies entry a that is not text',
        },
      ];
      for (const { input, expected } of EXAMPLES) {
        const layer = layerOf('broken', {}, { 'package.json': input });
        expect(versionProblems(layersOf(layer))).toEqual([
          `layers/broken/package.json ${expected}`,
        ]);
      }
    });
  });

  describe('withVersions()', () => {
    const text = JSON.stringify({
      name: '{{name}}',
      catalog: { vitest: '5.0.0' },
      devDependencies: { oxlint: '1.0.0', vitest: 'catalog:' },
      type: 'module',
    });

    it('sets the versions wherever they are pinned and keeps the rest and the key order', () => {
      const actual = withVersions(text, { vitest: '5.1.0', oxlint: '1.1.0', other: '1.0.0' });
      expect(actual).toBe(
        `${JSON.stringify(
          {
            name: '{{name}}',
            catalog: { vitest: '5.1.0' },
            devDependencies: { oxlint: '1.1.0', vitest: 'catalog:' },
            type: 'module',
          },
          undefined,
          2,
        )}\n`,
      );
    });

    it('returns the text itself when it pins none of the packages', () => {
      expect(withVersions(text, { typescript: '7.0.0' })).toBe(text);
    });
  });
});
