import { describe, expect, it } from 'bun:test';

import { blockLines, mergeJson, mergeTextBlock } from '../src/merge';

const owned = { fields: ['private', 'type'], objects: ['scripts', 'devDependencies'] };

const template = JSON.stringify({
  name: 'x-tooling',
  private: true,
  type: 'module',
  scripts: { test: 'bun test' },
  devDependencies: { oxlint: '2.0.0', typescript: '7.0.2' },
});

describe('merge', () => {
  describe('mergeJson()', () => {
    it('keeps the project own text when nothing owned differs', () => {
      const project = `{"name":"mine","private":true,"type":"module","scripts":{"test":"bun test"},"devDependencies":{"oxlint":"2.0.0","typescript":"7.0.2"}}`;
      expect(mergeJson(template, project, owned, [], 'package.json')).toEqual({
        kind: 'merged',
        text: project,
        changed: [],
      });
    });

    it('takes the owned fields and entries and keeps the project own', () => {
      const project = JSON.stringify({
        name: 'mine',
        dependencies: { cli: 'link:.links/cli' },
        scripts: { custom: 'x', test: 'old' },
        devDependencies: { oxlint: '1.0.0', zod: '1.0.0' },
      });
      const merged = mergeJson(template, project, owned, [], 'package.json');
      expect(merged.kind).toBe('merged');
      if (merged.kind !== 'merged') {
        return;
      }
      expect(merged.changed).toEqual([
        'private',
        'type',
        'scripts.test',
        'devDependencies.oxlint',
        'devDependencies.typescript',
      ]);
      expect(JSON.parse(merged.text)).toEqual({
        name: 'mine',
        private: true,
        type: 'module',
        dependencies: { cli: 'link:.links/cli' },
        scripts: { custom: 'x', test: 'bun test' },
        devDependencies: { oxlint: '2.0.0', zod: '1.0.0', typescript: '7.0.2' },
      });
      expect(merged.text.endsWith('}\n')).toBe(true);
    });

    it('puts a new field after the fields of the layers before, or first without them', () => {
      const own = '{"own":1,"base":[],"mine":2}';
      const rust = '{"languages/rust":[]}';
      const fields = { fields: ['languages/rust'], objects: [] };
      const after = mergeJson(rust, own, fields, ['base', 'tooling'], 'checks.json');
      expect(after.kind === 'merged' ? Object.keys(JSON.parse(after.text)) : []).toEqual([
        'own',
        'base',
        'languages/rust',
        'mine',
      ]);
      const first = mergeJson(rust, own, fields, ['other'], 'checks.json');
      expect(first.kind === 'merged' ? Object.keys(JSON.parse(first.text)) : []).toEqual([
        'languages/rust',
        'own',
        'base',
        'mine',
      ]);
    });

    it('adds an owned object that the project lacks', () => {
      const merged = mergeJson(template, '{"name":"mine"}', owned, [], 'package.json');
      expect(merged.kind === 'merged' ? merged.changed : []).toContain('scripts.test');
    });

    it('reports a text that is not JSON or not an object', () => {
      expect(mergeJson('[', '{}', owned, [], 'package.json')).toEqual({
        kind: 'problem',
        message: "The layer's package.json is not valid JSON.",
      });
      expect(mergeJson(template, '[]', owned, [], 'package.json')).toEqual({
        kind: 'problem',
        message: 'package.json is not a JSON object.',
      });
    });

    it('reports a template without an owned field or object, and a project object that is not one', () => {
      expect(mergeJson('{}', '{}', owned, [], 'package.json')).toEqual({
        kind: 'problem',
        message: "The layer's package.json has no private.",
      });
      expect(
        mergeJson('{"private":true,"type":"module"}', '{}', owned, [], 'package.json'),
      ).toEqual({
        kind: 'problem',
        message: "The layer's package.json has no scripts object.",
      });
      expect(mergeJson(template, '{"scripts":[]}', owned, [], 'package.json')).toEqual({
        kind: 'problem',
        message: 'scripts in package.json is not an object.',
      });
    });
  });

  describe('blockLines()', () => {
    const begin = '# project-template begin: words';

    it('gives the lines inside the block', () => {
      const text = `[package]\n\n${begin}\na = 1\nb = 2\n# project-template end\n`;
      expect(blockLines(text, '#', 'Cargo.toml')).toEqual(['a = 1', 'b = 2']);
    });

    it('reports a text without one block', () => {
      expect(blockLines('[package]\n', '#', 'Cargo.toml')).toBe(
        'Cargo.toml has no block between "# project-template begin" and "# project-template end" lines.',
      );
      expect(blockLines(`${begin}\n`, '#', 'Cargo.toml')).toBe(
        'Cargo.toml must have one line that starts with "# project-template begin" and one "# project-template end" line, or neither.',
      );
    });
  });

  describe('mergeTextBlock()', () => {
    const begin =
      "# project-template begin: the template's sync overwrites edits from here to the end line";
    const block = [begin, '/a/', '/b/', '# project-template end'];

    it('makes a missing file of only the block', () => {
      expect(mergeTextBlock(undefined, '#', ['/a/', '/b/'], '.gitignore')).toEqual({
        kind: 'merged',
        text: `${block.join('\n')}\n`,
        changed: ['block'],
      });
    });

    it('adds the block after the project lines, with an empty line between', () => {
      expect(mergeTextBlock('/own/', '#', ['/a/', '/b/'], '.gitignore')).toEqual({
        kind: 'merged',
        text: `/own/\n\n${block.join('\n')}\n`,
        changed: ['block'],
      });
    });

    it('rewrites only the block, and keeps the lines around it', () => {
      const own = ['/before/', begin, '/old/', '# project-template end', '/after/', ''].join('\n');
      expect(mergeTextBlock(own, '#', ['/a/', '/b/'], '.gitignore')).toEqual({
        kind: 'merged',
        text: ['/before/', ...block, '/after/', ''].join('\n'),
        changed: ['block'],
      });
    });

    it('finds the block by the start of its begin line', () => {
      const own = `# project-template begin, old words\n/a/\n/b/\n# project-template end\n`;
      const merged = mergeTextBlock(own, '#', ['/a/', '/b/'], '.gitignore');
      expect(merged).toEqual({ kind: 'merged', text: `${block.join('\n')}\n`, changed: ['block'] });
    });

    it('keeps the text and changes nothing when the block is current', () => {
      const own = `/own/\n\n${block.join('\n')}\n`;
      expect(mergeTextBlock(own, '#', ['/a/', '/b/'], '.gitignore')).toEqual({
        kind: 'merged',
        text: own,
        changed: [],
      });
    });

    it('refuses a file whose marks are not one begin and one end after it', () => {
      const twice = `${block.join('\n')}\n${block.join('\n')}\n`;
      expect(mergeTextBlock(twice, '#', [], '.gitignore').kind).toBe('problem');
      expect(mergeTextBlock(`${begin}\n`, '#', [], '.gitignore').kind).toBe('problem');
      expect(mergeTextBlock(`# project-template end\n${begin}\n`, '#', [], '.gitignore')).toEqual({
        kind: 'problem',
        message: '.gitignore has its "# project-template end" line before its begin line.',
      });
    });
  });
});
