import { describe, expect, it } from 'bun:test';

import {
  combineLayers,
  groupLayerFiles,
  layerProblems,
  layerSetPaths,
  missingRequirements,
  readLayerManifest,
  requiredLayers,
  requiresOrder,
  sameStartPairs,
  textLines,
  unknownLayers,
} from '../src/layers';
import { layerOf, layersOf, manifestOf, textOf } from './layer-fixture';

const pkg = JSON.stringify({ name: '{{name}}', type: 'module', scripts: { test: 't' } });

// A sound template: base starts a README and merges a .gitignore block;
// tooling requires it, owns bin/dev and a folder, starts and merges a
// package.json, and adds its own .gitignore lines.
const base = layerOf(
  'base',
  {
    starting: ['README.md'],
    merged: { json: [], text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }] },
  },
  { 'README.md': '# {{name}}\n', 'gitignore.lines': '/.scratch/temp/\n' },
);
const tooling = layerOf(
  'tooling',
  {
    requires: ['base'],
    owned: { files: ['bin/dev'], folders: ['tools/src/bootstrap'] },
    starting: ['tools/package.json'],
    merged: {
      json: [{ path: 'tools/package.json', fields: ['type'], objects: ['scripts'], lists: [] }],
      text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
    },
  },
  {
    'bin/dev': 'dev',
    'tools/src/bootstrap/a.ts': 'a',
    'tools/package.json': pkg,
    'gitignore.lines': '/tools/x/\n',
  },
);
const layers = layersOf(base, tooling);

describe('layers', () => {
  describe('readLayerManifest()', () => {
    const valid = manifestOf({
      description: 'Base.',
      requires: ['x'],
      owned: { files: ['a'], folders: ['b'] },
      starting: ['c'],
      merged: {
        json: [{ path: 'd.json', fields: ['f'], objects: ['o'], lists: [] }],
        text: [{ path: 'e', source: 's', comment: '#' }],
      },
    });

    it('reads every part', () => {
      expect(readLayerManifest(JSON.stringify(valid))).toEqual({
        kind: 'manifest',
        manifest: valid,
      });
    });

    interface InvalidExample {
      readonly description: string;
      readonly input: unknown;
      readonly expected: string;
    }
    const INVALID_EXAMPLES: readonly InvalidExample[] = [
      { description: 'an array', input: [], expected: 'sync.json is not an object' },
      {
        description: 'no description',
        input: { ...valid, description: 1 },
        expected: 'sync.json has no description text',
      },
      {
        description: 'no requires list',
        input: { ...valid, requires: 'x' },
        expected: 'sync.json has no requires list of texts',
      },
      {
        description: 'no owned folders',
        input: { ...valid, owned: { files: [] } },
        expected: 'sync.json has no owned object with files and folders lists of texts',
      },
      {
        description: 'no starting list',
        input: { ...valid, starting: undefined },
        expected: 'sync.json has no starting list of texts',
      },
      {
        description: 'no merged lists',
        input: { ...valid, merged: { json: [] } },
        expected: 'sync.json has no merged object with json and text lists',
      },
      {
        description: 'a JSON merge without objects',
        input: { ...valid, merged: { json: [{ path: 'd', fields: [] }], text: [] } },
        expected:
          'sync.json has a merged.json entry that is not an object with a path text and the lists of texts fields, objects and lists',
      },
      {
        description: 'a text merge with an empty comment',
        input: { ...valid, merged: { json: [], text: [{ path: 'e', source: 's', comment: '' }] } },
        expected:
          'sync.json has a merged.text entry that is not an object with path, source and comment texts',
      },
      {
        description: 'a text merge without a source',
        input: { ...valid, merged: { json: [], text: [{ path: 'e', comment: '#' }] } },
        expected:
          'sync.json has a merged.text entry that is not an object with path, source and comment texts',
      },
    ];
    for (const example of INVALID_EXAMPLES) {
      it(`reports ${example.description}`, () => {
        expect(readLayerManifest(JSON.stringify(example.input))).toEqual({
          kind: 'problem',
          message: example.expected,
        });
      });
    }

    it('reports text that is not JSON', () => {
      expect(readLayerManifest('{')).toEqual({
        kind: 'problem',
        message: 'sync.json is not valid JSON',
      });
    });
  });

  describe('groupLayerFiles()', () => {
    it('groups the files by the nearest folder with a sync.json', () => {
      const grouped = groupLayerFiles([
        'base/sync.json',
        'base/README.md',
        'languages/rust/sync.json',
        'languages/rust/src/main.rs',
      ]);
      expect(grouped.problems).toEqual([]);
      expect(grouped.layers).toEqual(
        new Map([
          ['base', ['sync.json', 'README.md']],
          ['languages/rust', ['sync.json', 'src/main.rs']],
        ]),
      );
    });

    it('reports a file in no layer, a layer in a layer, and layers/ as a layer', () => {
      const grouped = groupLayerFiles([
        'sync.json',
        'languages/notes.md',
        'base/sync.json',
        'base/inner/sync.json',
      ]);
      expect(grouped.problems).toEqual([
        'layers/sync.json: layers/ itself is no layer',
        'layers/base/inner is a layer inside the layer layers/base',
        'layers/sync.json is in no layer: no folder above it has a sync.json',
        'layers/languages/notes.md is in no layer: no folder above it has a sync.json',
      ]);
    });
  });

  describe('layerProblems()', () => {
    it('finds nothing in sound layers', () => {
      expect(layerProblems(layers)).toEqual([]);
    });

    it('reports a description that is not one line', () => {
      const bad = { ...base, manifest: { ...base.manifest, description: 'a\nb' } };
      expect(layerProblems(layersOf(bad, tooling))).toEqual([
        'layers/base/sync.json: description must be one line of text',
      ]);
    });

    it('reports an unknown requirement, a layer that requires itself, and a cycle', () => {
      const unknown = { ...base, manifest: { ...base.manifest, requires: ['nope'] } };
      expect(layerProblems(layersOf(unknown, tooling))).toEqual([
        'layers/base/sync.json: requires the unknown layer nope',
      ]);
      const cyclic = { ...base, manifest: { ...base.manifest, requires: ['tooling'] } };
      expect(layerProblems(layersOf(cyclic, tooling))).toEqual([
        'The layer base requires itself through other layers',
        'The layer tooling requires itself through other layers',
      ]);
      const self = { ...base, manifest: { ...base.manifest, requires: ['base'] } };
      expect(layerProblems(layersOf(self))).toContain(
        'layers/base/sync.json: the layer requires itself',
      );
    });

    it('reports an unlisted file, a missing one, an empty folder, and a path in two roles', () => {
      const bad = layerOf(
        'base',
        {
          owned: { files: ['a.md', 'f/x'], folders: ['f', 'empty'] },
          starting: ['a.md', 'missing'],
        },
        { 'a.md': 'a', 'f/x': 'x', extra: 'e' },
      );
      expect(layerProblems(layersOf(bad))).toEqual([
        'layers/base/extra is not in its sync.json',
        'layers/base/missing is in its sync.json but missing',
        'layers/base/empty/ is in its sync.json but has no files',
        'layers/base/sync.json: f/x sits in an owned folder, which owns it already',
        'layers/base/sync.json: lists a.md in two roles',
      ]);
    });

    it('reports a path that two layers own or start, or one in another layer’s owned folder', () => {
      const other = layerOf(
        'other',
        { owned: { files: ['bin/dev', 'tools/src/bootstrap/b.ts'], folders: [] } },
        { 'bin/dev': 'dev', 'tools/src/bootstrap/b.ts': 'b' },
      );
      expect(layerProblems(layersOf(base, tooling, other))).toEqual([
        'The layers tooling and other both own or start bin/dev, or merge into it differently',
        'layers/other has tools/src/bootstrap/b.ts, inside the folder tools/src/bootstrap that tooling owns',
      ]);
    });

    it('lets two layers that no layer needs together start the same file', () => {
      const plain = layerOf('plain', { requires: ['base'], starting: ['a.ts'] }, { 'a.ts': 'a' });
      const react = layerOf('react', { requires: ['base'], starting: ['a.ts'] }, { 'a.ts': 'b' });
      expect(layerProblems(layersOf(base, tooling, plain, react))).toEqual([]);
    });

    const clash = 'The layers plain and react both own or start a.ts, or merge into it differently';
    const startsA = { starting: ['a.ts'] };
    const sameStartCases = [
      {
        description: 'reports the same starting file in a layer and one that requires it',
        others: [
          layerOf('plain', startsA, { 'a.ts': 'a' }),
          layerOf('react', { ...startsA, requires: ['plain'] }, { 'a.ts': 'b' }),
        ],
      },
      {
        description: 'reports the same starting file in two layers that a third requires',
        others: [
          layerOf('plain', startsA, { 'a.ts': 'a' }),
          layerOf('react', startsA, { 'a.ts': 'b' }),
          layerOf('both', { requires: ['plain', 'react'] }, {}),
        ],
      },
      {
        description: 'reports the same starting file in two layers needed through others',
        others: [
          layerOf('plain', startsA, { 'a.ts': 'a' }),
          layerOf('react', startsA, { 'a.ts': 'b' }),
          layerOf('middle', { requires: ['react'] }, {}),
          layerOf('both', { requires: ['plain', 'middle'] }, {}),
        ],
      },
    ];
    for (const { description, others } of sameStartCases) {
      it(description, () => {
        expect(layerProblems(layersOf(...others))).toEqual([clash]);
      });
    }

    it('reports a file that one layer owns and two alternatives start', () => {
      const plain = layerOf('plain', startsA, { 'a.ts': 'a' });
      const react = layerOf('react', startsA, { 'a.ts': 'b' });
      const owner = layerOf('owner', { owned: { files: ['a.ts'], folders: [] } }, { 'a.ts': 'c' });
      expect(layerProblems(layersOf(plain, react, owner))).toEqual([
        'The layers plain and owner both own or start a.ts, or merge into it differently',
      ]);
    });

    it('lets layers merge into one file, and a JSON merge be a starting file', () => {
      const other = layerOf(
        'other',
        {
          merged: {
            json: [{ path: 'tools/package.json', fields: [], objects: ['scripts'], lists: [] }],
            text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
          },
        },
        { 'tools/package.json': '{ "scripts": { "lint": "l" } }', 'gitignore.lines': '/o/\n' },
      );
      expect(layerProblems(layersOf(base, tooling, other))).toEqual([]);
    });

    it('lets a layer merge a block into its own starting text file, whose lines sit in a source', () => {
      const rust = layerOf(
        'rust',
        {
          starting: ['Cargo.toml'],
          merged: {
            json: [],
            text: [{ path: 'Cargo.toml', source: 'Cargo.toml.lines', comment: '#' }],
          },
        },
        { 'Cargo.toml': '[package]\n', 'Cargo.toml.lines': '[lints]\n' },
      );
      expect(layerProblems(layersOf(rust))).toEqual([]);
      expect(combineLayers(layersOf(rust), ['rust']).text).toEqual([
        { path: 'Cargo.toml', comment: '#', lines: ['[lints]'], mode: 0o644 },
      ]);
    });

    it('reports a missing source, a source that is a file of the project, and a .gitignore file', () => {
      const bad = layerOf(
        'bad',
        {
          starting: ['Cargo.toml'],
          owned: { files: [], folders: ['f'] },
          merged: {
            json: [],
            text: [
              { path: 'a', source: 'a.lines', comment: '#' },
              { path: 'b', source: 'Cargo.toml', comment: '#' },
              { path: 'c', source: 'f/c.lines', comment: '#' },
            ],
          },
        },
        { 'Cargo.toml': '[package]\n', 'f/c.lines': 'c\n', 'sub/.gitignore': '/x/\n' },
      );
      expect(layerProblems(layersOf(bad))).toEqual([
        'layers/bad/sub/.gitignore is named .gitignore, which Git reads in place: give its lines another name, such as gitignore.lines, as a merged text source',
        'layers/bad/sync.json: the source Cargo.toml is also a file of the project',
        'layers/bad/sync.json: the source f/c.lines is also a file of the project',
        'layers/bad/sub/.gitignore is not in its sync.json',
        'layers/bad/a.lines is in its sync.json but missing',
      ]);
    });

    it('lets layers use the same source name, and reports a placeholder in the lines of a block', () => {
      const rust = layerOf(
        'rust',
        {
          merged: {
            json: [],
            text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
          },
        },
        { 'gitignore.lines': '/{{name}}/\n' },
      );
      expect(layerProblems(layersOf(base, rust))).toEqual([
        'layers/rust/gitignore.lines has a placeholder in its lines for the block, which sync does not fill: {{name}}',
      ]);
    });

    it('reports two layers that own one JSON part, a JSON file without it, and different comments', () => {
      const other = layerOf(
        'other',
        {
          merged: {
            json: [
              { path: 'tools/package.json', fields: ['type'], objects: ['scripts'], lists: [] },
              { path: 'x.json', fields: ['f'], objects: [], lists: [] },
            ],
            text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '//' }],
          },
        },
        {
          'tools/package.json': '{ "type": "commonjs", "scripts": { "test": "u" } }',
          'x.json': '{}',
          'gitignore.lines': '/o/\n',
        },
      );
      expect(layerProblems(layersOf(base, tooling, other))).toEqual([
        'The layers tooling and other both own type in tools/package.json',
        'The layers tooling and other both own scripts.test in tools/package.json',
        'layers/other/x.json has no f',
        'The layers mark the block of .gitignore with different comments',
      ]);
    });

    it('reports a field that one layer owns whole and another owns the entries of', () => {
      const other = layerOf(
        'other',
        {
          merged: {
            json: [{ path: 'tools/package.json', fields: ['scripts'], objects: [], lists: [] }],
            text: [],
          },
        },
        { 'tools/package.json': '{ "scripts": { "lint": "l" } }' },
      );
      expect(layerProblems(layersOf(base, tooling, other))).toEqual([
        'The layer other owns the field scripts of tools/package.json, whose entries tooling owns',
      ]);
    });

    it('reports a field whose entries another layer owns, in the other direction', () => {
      const other = layerOf(
        'other',
        {
          merged: {
            json: [{ path: 'tools/package.json', fields: [], objects: ['type'], lists: [] }],
            text: [],
          },
        },
        { 'tools/package.json': '{ "type": { "kind": "module" } }' },
      );
      expect(layerProblems(layersOf(base, tooling, other))).toEqual([
        'The layer tooling owns the field type of tools/package.json, whose entries other owns',
      ]);
    });

    it('reports a name that one layer lists both as a field and as an object', () => {
      const both = layerOf(
        'both',
        {
          merged: {
            json: [{ path: 'x.json', fields: ['f'], objects: ['f'], lists: [] }],
            text: [],
          },
        },
        { 'x.json': '{ "f": { "k": "v" } }' },
      );
      expect(layerProblems(layersOf(both))).toEqual([
        'The layer both owns the field f of x.json, whose entries both owns',
      ]);
    });

    it('lets layers add items to one list, and reports an item twice, a missing list and a field', () => {
      function adding(name: string, text: string, fields: readonly string[] = []) {
        const json = [{ path: 'x.json', fields, objects: [], lists: ['extends'] }];
        return layerOf(name, { merged: { json, text: [] } }, { 'x.json': text });
      }
      const one = adding('one', '{ "extends": ["./a.json"] }');
      expect(layerProblems(layersOf(one, adding('two', '{ "extends": ["./b.json"] }')))).toEqual(
        [],
      );
      expect(layerProblems(layersOf(one, adding('two', '{ "extends": ["./a.json"] }')))).toEqual([
        'The layers one and two both own extends[./a.json] in x.json',
      ]);
      expect(layerProblems(layersOf(adding('one', '{ "extends": "./a.json" }')))).toEqual([
        'layers/one/x.json has no extends list of texts',
      ]);
      const whole = adding('one', '{ "extends": ["./a.json"] }', ['extends']);
      expect(layerProblems(layersOf(whole))).toEqual([
        'The layer one owns the field extends of x.json, whose entries one owns',
      ]);
    });

    it('reports a placeholder in an owned JSON part, and a block mark among a layer lines', () => {
      const other = layerOf(
        'other',
        {
          merged: {
            json: [{ path: 'x.json', fields: ['f'], objects: [], lists: [] }],
            text: [{ path: 'y.txt', source: 'y.lines', comment: '#' }],
          },
        },
        { 'x.json': '{ "f": "{{name}}" }', 'y.lines': '/a/\n# project-template end\n' },
      );
      expect(layerProblems(layersOf(other))).toEqual([
        'layers/other/x.json has a placeholder in a part it owns, which sync does not fill: {{name}}',
        'layers/other/y.lines has a line that marks the begin or the end of a block',
      ]);
    });
  });

  describe('requirements', () => {
    it('finds unknown layers and the requirements that a list lacks', () => {
      expect(unknownLayers(layers, ['tooling', 'nope'])).toEqual(['nope']);
      expect(missingRequirements(layers, ['tooling'])).toEqual([
        { layer: 'tooling', missing: ['base'] },
      ]);
      expect(missingRequirements(layers, ['base', 'tooling'])).toEqual([]);
    });

    it('orders the layers after those they require, and otherwise as given', () => {
      const other = layerOf('other', {}, {});
      expect(requiresOrder(layersOf(base, tooling, other), ['tooling', 'other', 'base'])).toEqual([
        'other',
        'base',
        'tooling',
      ]);
      expect(requiresOrder(layers, ['tooling'])).toEqual(['tooling']);
    });
  });

  describe('requiredLayers()', () => {
    it('gives the layers named and all that they require, through others too', () => {
      const top = layerOf('top', { requires: ['tooling'] }, {});
      const other = layerOf('other', {}, {});
      expect(requiredLayers(layersOf(base, tooling, top, other), ['top'])).toEqual(
        new Set(['top', 'tooling', 'base']),
      );
    });
  });

  describe('sameStartPairs()', () => {
    const startsA = { starting: ['a', 'b'] };
    const same = layersOf(
      layerOf('one', startsA, {}),
      layerOf('two', { starting: ['b'] }, {}),
      layerOf('three', startsA, {}),
      layerOf('other', { starting: ['c'] }, {}),
    );

    it('gives each pair of the names that start the same file once', () => {
      expect(sameStartPairs(same, ['one', 'other', 'two', 'three', 'one'])).toEqual([
        ['one', 'two'],
        ['one', 'three'],
        ['two', 'three'],
      ]);
    });

    it('gives none for layers that start other files', () => {
      expect(sameStartPairs(same, ['one', 'other'])).toEqual([]);
    });
  });

  describe('combineLayers()', () => {
    it('gives the owned, starting and merged files of the layers, in requires order', () => {
      const set = combineLayers(layers, ['tooling', 'base']);
      expect([...set.owned.keys()]).toEqual(['bin/dev', 'tools/src/bootstrap/a.ts']);
      expect(set.folders).toEqual(['tools/src/bootstrap']);
      expect([...set.starting.keys()]).toEqual(['README.md', 'tools/package.json']);
      expect(set.json).toEqual([
        {
          path: 'tools/package.json',
          sources: [{ text: pkg, fields: ['type'], objects: ['scripts'], lists: [] }],
          mode: 0o644,
        },
      ]);
      expect(set.text).toEqual([
        { path: '.gitignore', comment: '#', lines: ['/.scratch/temp/', '/tools/x/'], mode: 0o644 },
      ]);
      expect(textOf(set.owned.get('bin/dev')?.bytes ?? new Uint8Array())).toBe('dev');
    });

    it('gives only the layers listed', () => {
      const set = combineLayers(layers, ['base']);
      expect(set.owned.size).toBe(0);
      expect(set.text[0]?.lines).toEqual(['/.scratch/temp/']);
    });
  });

  describe('textLines()', () => {
    it('splits the lines without the empty one after the final newline', () => {
      expect(textLines('a\nb\n')).toEqual(['a', 'b']);
      expect(textLines('a\nb')).toEqual(['a', 'b']);
      expect(textLines('')).toEqual([]);
    });
  });

  describe('layerSetPaths()', () => {
    it('lists the owned, folder and merged paths, sorted, once each', () => {
      const set = combineLayers(layers, ['base', 'tooling']);
      expect(layerSetPaths(set, ['tools/src/bootstrap/a.ts', 'tools/src/bootstrap/z.ts'])).toEqual([
        '.gitignore',
        'bin/dev',
        'tools/package.json',
        'tools/src/bootstrap/a.ts',
        'tools/src/bootstrap/z.ts',
      ]);
    });
  });
});
