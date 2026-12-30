import { describe, expect, it } from 'bun:test';

import type { TemplateFile } from '../src/files';
import { combineLayers } from '../src/layers';
import { planFileCopies, planOwnedCopies } from '../src/owned-copies';
import { bytesOf, fileOf, layerOf, layersOf, textOf } from './layer-fixture';

const templatePackage = JSON.stringify({
  name: '{{name}}',
  type: 'module',
  devDependencies: { oxlint: '2.0.0' },
});

// One layer that owns a file and a folder, merges a package.json that it
// starts, and merges a .gitignore block, and one that merges into both too.
const layers = layersOf(
  {
    ...layerOf(
      'tooling',
      {
        owned: { files: ['bin/dev'], folders: ['tools/src/bootstrap'] },
        starting: ['tools/package.json'],
        merged: {
          json: [
            {
              path: 'tools/package.json',
              fields: ['type'],
              objects: ['devDependencies'],
              lists: [],
            },
          ],
          text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
        },
      },
      {
        'tools/src/bootstrap/a.ts': 'a',
        'tools/package.json': templatePackage,
        'gitignore.lines': '/a/\n',
      },
    ),
  },
  layerOf(
    'extra',
    {
      requires: ['tooling'],
      merged: {
        json: [{ path: 'tools/package.json', fields: [], objects: ['devDependencies'], lists: [] }],
        text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
      },
    },
    {
      'tools/package.json': '{ "devDependencies": { "extra": "1.0.0" } }',
      'gitignore.lines': '/b/\n',
    },
  ),
);

// The tooling layer's bin/dev is executable.
const executable = new Map(layers);
const tooling = layers.get('tooling');
if (tooling !== undefined) {
  executable.set('tooling', {
    ...tooling,
    files: new Map([...tooling.files, ['bin/dev', fileOf('dev', 0o755)]]),
  });
}
const set = combineLayers(executable, ['tooling', 'extra']);

const block = [
  "# project-template begin: the template's sync overwrites edits from here to the end line",
  '/a/',
  '/b/',
  '# project-template end',
  '',
].join('\n');
const syncedPackage = JSON.stringify({
  name: 'mine',
  type: 'module',
  devDependencies: { oxlint: '2.0.0', extra: '1.0.0' },
});

// A project that equals what the layers give it.
const equalFiles: ReadonlyMap<string, TemplateFile> = new Map([
  ['bin/dev', fileOf('dev', 0o755)],
  ['tools/src/bootstrap/a.ts', fileOf('a')],
  ['tools/package.json', fileOf(syncedPackage)],
  ['.gitignore', fileOf(block)],
]);

function withFiles(...files: readonly (readonly [string, TemplateFile | undefined])[]) {
  const project = new Map(equalFiles);
  for (const [path, file] of files) {
    if (file === undefined) {
      project.delete(path);
    } else {
      project.set(path, file);
    }
  }
  return project;
}

describe('owned-copies', () => {
  describe('planOwnedCopies()', () => {
    it('plans nothing when the copies are equal', () => {
      expect(planOwnedCopies(set, equalFiles)).toEqual({
        kind: 'plan',
        plan: { changes: [], writes: [], removals: [], changedJson: [] },
      });
    });

    it('adds a missing file and updates a different one, with the layer mode', () => {
      const actual = planOwnedCopies(
        set,
        withFiles(['bin/dev', undefined], ['tools/src/bootstrap/a.ts', fileOf('changed')]),
      );
      expect(actual.kind === 'plan' ? actual.plan.changes : []).toEqual([
        { kind: 'add', path: 'bin/dev', parts: [] },
        { kind: 'update', path: 'tools/src/bootstrap/a.ts', parts: [] },
      ]);
      expect(actual.kind === 'plan' ? actual.plan.writes.map(({ mode }) => mode) : []).toEqual([
        0o755, 0o644,
      ]);
    });

    it('removes a file of an owned folder that the layers lack', () => {
      const actual = planOwnedCopies(set, withFiles(['tools/src/bootstrap/old.ts', fileOf('o')]));
      expect(actual.kind === 'plan' ? actual.plan.removals : []).toEqual([
        'tools/src/bootstrap/old.ts',
      ]);
    });

    it('compares as bytes, so a changed line ending differs', () => {
      const actual = planOwnedCopies(set, withFiles(['bin/dev', fileOf('dev\r', 0o755)]));
      expect(actual.kind === 'plan' ? actual.plan.changes : []).toEqual([
        { kind: 'update', path: 'bin/dev', parts: [] },
      ]);
    });

    it('compares the permission bits, and names the mode when only it differs', () => {
      const actual = planOwnedCopies(set, withFiles(['bin/dev', fileOf('dev')]));
      expect(actual.kind === 'plan' ? actual.plan.changes : []).toEqual([
        { kind: 'update', path: 'bin/dev', parts: ['mode'] },
      ]);
      expect(actual.kind === 'plan' ? actual.plan.writes : []).toEqual([
        { path: 'bin/dev', bytes: bytesOf('dev'), mode: 0o755 },
      ]);
    });

    it('merges every layer part into a JSON file, keeping what is the project own', () => {
      const own = JSON.stringify({ name: 'mine', devDependencies: { oxlint: '1.0.0', own: '1' } });
      const actual = planOwnedCopies(set, withFiles(['tools/package.json', fileOf(own)]));
      expect(actual.kind).toBe('plan');
      if (actual.kind !== 'plan') {
        return;
      }
      expect(actual.plan.changedJson).toEqual(['tools/package.json']);
      expect(actual.plan.changes).toEqual([
        {
          kind: 'update',
          path: 'tools/package.json',
          parts: ['type', 'devDependencies.oxlint', 'devDependencies.extra'],
        },
      ]);
      const [write] = actual.plan.writes;
      expect(JSON.parse(textOf(write?.bytes ?? new Uint8Array()))).toEqual({
        name: 'mine',
        type: 'module',
        devDependencies: { oxlint: '2.0.0', own: '1', extra: '1.0.0' },
      });
    });

    it('makes a missing merged JSON file that is no starting file from the layers', () => {
      const only = combineLayers(layers, ['extra']);
      const actual = planOwnedCopies(only, new Map());
      expect(actual.kind === 'plan' ? actual.plan.changes : []).toEqual([
        { kind: 'add', path: '.gitignore', parts: ['block'] },
        { kind: 'add', path: 'tools/package.json', parts: ['devDependencies.extra'] },
      ]);
      const written = actual.kind === 'plan' ? actual.plan.writes.at(-1) : undefined;
      expect(textOf(written?.bytes ?? new Uint8Array()).endsWith('}\n')).toBe(true);
    });

    it('writes the layers lines in the block of a text file, keeping the project lines', () => {
      const actual = planOwnedCopies(set, withFiles(['.gitignore', fileOf('/own/\n')]));
      expect(actual.kind === 'plan' ? actual.plan.changes : []).toEqual([
        { kind: 'update', path: '.gitignore', parts: ['block'] },
      ]);
      expect(
        actual.kind === 'plan' ? actual.plan.writes.map(({ bytes }) => textOf(bytes)) : [],
      ).toEqual([`/own/\n\n${block}`]);
      const missing = planOwnedCopies(set, withFiles(['.gitignore', undefined]));
      expect(missing.kind === 'plan' ? missing.plan.changes : []).toEqual([
        { kind: 'add', path: '.gitignore', parts: ['block'] },
      ]);
    });

    it("adds a layer's items to a list of a JSON file with comments", () => {
      const lint = layersOf(
        layerOf(
          'react',
          {
            merged: {
              json: [{ path: 'lint.json', fields: [], objects: [], lists: ['extends'] }],
              text: [],
            },
          },
          { 'lint.json': '{ "extends": ["./react.json"] }\n' },
        ),
      );
      const own = new Map([['lint.json', fileOf('// Mine.\n{ "extends": ["./base.json"] }\n')]]);
      const actual = planOwnedCopies(combineLayers(lint, ['react']), own);
      expect(actual.kind === 'plan' ? actual.plan.changes : actual.problems).toEqual([
        { kind: 'update', path: 'lint.json', parts: ['extends[./react.json]'] },
      ]);
      const written = actual.kind === 'plan' ? actual.plan.writes[0] : undefined;
      expect(textOf(written?.bytes ?? bytesOf(''))).toBe(
        '// Mine.\n{ "extends": ["./base.json", "./react.json"] }\n',
      );
    });

    it('keeps the fields that layers merge into one JSON file in requires order', () => {
      const checks = layersOf(
        layerOf(
          'tooling',
          { merged: { json: [{ path: 'c.json', fields: [], objects: [], lists: [] }], text: [] } },
          { 'c.json': '{}\n' },
        ),
        layerOf(
          'one',
          {
            merged: {
              json: [{ path: 'c.json', fields: ['one'], objects: [], lists: [] }],
              text: [],
            },
          },
          { 'c.json': '{ "one": [] }\n' },
        ),
        layerOf(
          'two',
          {
            requires: ['one'],
            merged: {
              json: [{ path: 'c.json', fields: ['two'], objects: [], lists: [] }],
              text: [],
            },
          },
          { 'c.json': '{ "two": [] }\n' },
        ),
      );
      const actual = planOwnedCopies(combineLayers(checks, ['two', 'tooling', 'one']), new Map());
      const written = actual.kind === 'plan' ? actual.plan.writes[0] : undefined;
      expect(Object.keys(JSON.parse(textOf(written?.bytes ?? bytesOf('{}'))))).toEqual([
        'one',
        'two',
      ]);
    });

    it('reports a missing starting text file that a layer merges a block into', () => {
      const cargo = layersOf(
        layerOf(
          'rust',
          {
            starting: ['Cargo.toml'],
            merged: {
              json: [],
              text: [{ path: 'Cargo.toml', source: 'Cargo.toml.lines', comment: '#' }],
            },
          },
          { 'Cargo.toml': '[package]\n', 'Cargo.toml.lines': '[lints]\n' },
        ),
      );
      expect(planOwnedCopies(combineLayers(cargo, ['rust']), new Map())).toEqual({
        kind: 'problems',
        problems: ['Cargo.toml is missing'],
      });
    });

    it('reports a missing starting JSON file, and files that cannot be merged', () => {
      expect(planOwnedCopies(set, withFiles(['tools/package.json', undefined]))).toEqual({
        kind: 'problems',
        problems: ['tools/package.json is missing'],
      });
      const broken = planOwnedCopies(
        set,
        withFiles(['tools/package.json', fileOf('[')], ['.gitignore', fileOf(`${block}${block}`)]),
      );
      expect(broken).toEqual({
        kind: 'problems',
        problems: [
          'tools/package.json is not valid JSON.',
          '.gitignore must have one line that starts with "# project-template begin" and one "# project-template end" line, or neither.',
        ],
      });
    });
  });

  describe('planFileCopies()', () => {
    it('compares modes as Git stores them: only whether a file is executable', () => {
      const file = (mode: number) => new Map([['a.md', { bytes: bytesOf('a'), mode }]]);
      expect(planFileCopies(file(0o664), file(0o644)).changes).toEqual([]);
      expect(planFileCopies(file(0o775), file(0o755)).changes).toEqual([]);
      expect(planFileCopies(file(0o755), file(0o644)).changes).toEqual([
        { kind: 'update', path: 'a.md', parts: ['mode'] },
      ]);
    });

    it('adds, updates and removes files to make the present ones equal the wanted ones', () => {
      const wanted = new Map([
        ['a.md', { bytes: bytesOf('a'), mode: 0o644 }],
        ['b.md', { bytes: bytesOf('b'), mode: 0o644 }],
      ]);
      const present = new Map([
        ['b.md', { bytes: bytesOf('old'), mode: 0o644 }],
        ['c.md', { bytes: bytesOf('c'), mode: 0o644 }],
      ]);
      expect(planFileCopies(wanted, present)).toEqual({
        changes: [
          { kind: 'add', path: 'a.md', parts: [] },
          { kind: 'update', path: 'b.md', parts: [] },
          { kind: 'remove', path: 'c.md', parts: [] },
        ],
        writes: [
          { path: 'a.md', bytes: bytesOf('a'), mode: 0o644 },
          { path: 'b.md', bytes: bytesOf('b'), mode: 0o644 },
        ],
        removals: ['c.md'],
      });
    });
  });
});
