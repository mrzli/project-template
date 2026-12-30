import { describe, expect, it } from 'bun:test';

import { TOML } from 'bun';

import { combineLayers } from '../src/layers';
import {
  fillPlaceholders,
  planProjectFiles,
  takesName,
  writeProjectFiles,
} from '../src/project-files';
import { bytesOf, fileOf, layerOf, layersOf, textOf } from './layer-fixture';

const values = { name: 'app', owner: 'me', description: 'An app.' };

// A base layer that starts a README and merges a .gitignore block, and a
// tooling layer that owns bin/dev and starts and merges a package.json.
const layers = layersOf(
  layerOf(
    'base',
    {
      starting: ['README.md'],
      merged: { json: [], text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }] },
    },
    { 'README.md': '# {{name}} by {{owner}}\n\n{{description}}\n', 'gitignore.lines': '/tmp/\n' },
  ),
  {
    ...layerOf(
      'tooling',
      {
        owned: { files: ['bin/dev'], folders: [] },
        starting: ['tools/package.json'],
        merged: {
          json: [{ path: 'tools/package.json', fields: ['type'], objects: [], lists: [] }],
          text: [],
        },
      },
      { 'tools/package.json': '{ "name": "{{name}}-tooling", "type": "module" }' },
    ),
  },
);
const withBinDev = new Map(layers);
const tooling = layers.get('tooling');
if (tooling !== undefined) {
  withBinDev.set('tooling', {
    ...tooling,
    files: new Map([...tooling.files, ['bin/dev', { bytes: new Uint8Array([0xff]), mode: 0o755 }]]),
  });
}
const set = combineLayers(withBinDev, ['base', 'tooling']);

describe('project-files', () => {
  describe('takesName()', () => {
    const files = {
      'Cargo.toml': '[workspace]\n',
      'apps/cli/Cargo.toml': 'name = "{{name}}"\n',
      'tools/package.json': '{ "name": "{{name}}-tooling" }\n',
      'other/package.json': '{ "private": true }\n',
    };
    const starting = combineLayers(
      layersOf(layerOf('base', { starting: Object.keys(files) }, files)),
      ['base'],
    ).starting;

    it('is true when a file of that name with {{name}} is to be written, in any folder', () => {
      expect(takesName(starting, new Map(), 'Cargo.toml')).toBe(true);
      expect(takesName(starting, new Map(), 'package.json')).toBe(true);
    });

    it('is false when the project has that file', () => {
      const existing = new Map([['apps/cli/Cargo.toml', fileOf('own\n')]]);
      expect(takesName(starting, existing, 'Cargo.toml')).toBe(false);
    });

    it('is false when the file of that name has no {{name}}', () => {
      const existing = new Map([['tools/package.json', fileOf('own\n')]]);
      expect(takesName(starting, existing, 'package.json')).toBe(false);
    });

    it('is false when only files of other names take the name', () => {
      expect(takesName(starting, new Map(), 'Dockerfile')).toBe(false);
    });
  });

  describe('planProjectFiles()', () => {
    it('fills in the starting files and adds the owned and merged files, with their modes', () => {
      const planned = planProjectFiles({ set, values, existing: new Map() });
      expect(planned.kind).toBe('files');
      if (planned.kind !== 'files') {
        return;
      }
      const written = Object.fromEntries(
        planned.plan.writes.map(({ path, bytes, mode }) => [path, [textOf(bytes), mode]]),
      );
      expect(written).toEqual({
        'README.md': ['# app by me\n\nAn app.\n', 0o644],
        'tools/package.json': ['{ "name": "app-tooling", "type": "module" }', 0o644],
        'bin/dev': [textOf(new Uint8Array([0xff])), 0o755],
        '.gitignore': [
          "# project-template begin: the template's sync overwrites edits from here to the end line\n/tmp/\n# project-template end\n",
          0o644,
        ],
      });
      expect(planned.plan.writes.find(({ path }) => path === 'bin/dev')?.bytes).toEqual(
        new Uint8Array([0xff]),
      );
      expect(planned.plan.kept).toEqual([]);
    });

    it('keeps the starting files that the project has, and merges into its own files', () => {
      const planned = planProjectFiles({
        set,
        values,
        existing: new Map([
          ['README.md', fileOf('# Mine\n')],
          ['.gitignore', fileOf('/own/\n')],
        ]),
      });
      expect(planned.kind === 'files' ? planned.plan.kept : []).toEqual(['README.md']);
      const paths = planned.kind === 'files' ? planned.plan.writes.map(({ path }) => path) : [];
      expect(paths.toSorted()).toEqual(['.gitignore', 'bin/dev', 'tools/package.json']);
      const gitignore =
        planned.kind === 'files'
          ? planned.plan.writes.find(({ path }) => path === '.gitignore')
          : undefined;
      expect(
        textOf(gitignore?.bytes ?? new Uint8Array()).startsWith('/own/\n\n# project-template'),
      ).toBe(true);
    });

    it('escapes the values in a TOML file, and only there', () => {
      const description = 'A "quoted" C:\\path,\twith a tab and \u007F.';
      const text = 'description = "{{description}}"\n';
      const rust = layersOf(
        layerOf(
          'rust',
          { starting: ['Cargo.toml', 'a.txt'] },
          { 'Cargo.toml': text, 'a.txt': text },
        ),
      );
      const planned = planProjectFiles({
        set: combineLayers(rust, ['rust']),
        values: { ...values, description },
        existing: new Map(),
      });
      const texts = new Map(
        planned.kind === 'files'
          ? planned.plan.writes.map(({ path, bytes }) => [path, textOf(bytes)])
          : [],
      );
      expect(TOML.parse(texts.get('Cargo.toml') ?? '')).toEqual({ description });
      expect(texts.get('a.txt')).toBe(`description = "${description}"\n`);
    });

    it('reports a starting file that is not UTF-8 text, and an unknown placeholder', () => {
      const bad = layersOf({
        path: 'base',
        manifest: layerOf('base', { starting: ['a', 'b'] }, {}).manifest,
        files: new Map([
          ['a', { bytes: new Uint8Array([0xff]), mode: 0o644 }],
          ['b', fileOf('{{name}} {{nope}}')],
        ]),
      });
      expect(
        planProjectFiles({ set: combineLayers(bad, ['base']), values, existing: new Map() }),
      ).toEqual({
        kind: 'problems',
        problems: [
          'The starting file a is not UTF-8 text',
          'The starting file b has an unknown placeholder: {{nope}}',
        ],
      });
    });
  });

  describe('writeProjectFiles()', () => {
    it('writes each file into the project folder with its mode', async () => {
      const written: string[] = [];
      await writeProjectFiles(
        '/work/app',
        [{ path: 'bin/dev', bytes: bytesOf('dev'), mode: 0o755 }],
        (path, bytes, mode) => {
          written.push(`${path} ${textOf(bytes)} ${mode.toString(8)}`);
          return Promise.resolve();
        },
      );
      expect(written).toEqual(['/work/app/bin/dev dev 755']);
    });
  });

  describe('fillPlaceholders()', () => {
    it('fills every placeholder, each time it occurs', () => {
      expect(fillPlaceholders('{{name}}-tooling {{name}} {{owner}}: {{description}}', values)).toBe(
        'app-tooling app me: An app.',
      );
    });

    it('keeps placeholder text in a value as it is', () => {
      expect(fillPlaceholders('{{description}}', { ...values, description: '{{name}}' })).toBe(
        '{{name}}',
      );
    });

    it('leaves the fill marks for the skill', () => {
      const mark = "<!-- fill: the project's purpose -->";
      expect(fillPlaceholders(mark, values)).toBe(mark);
    });
  });
});
