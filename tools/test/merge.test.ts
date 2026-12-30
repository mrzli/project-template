import { describe, expect, it } from 'bun:test';

import { mergeJson, mergeJsonLists, mergeTextBlock } from '../src/merge';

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

    describe('the place of a new entry of an owned object', () => {
      interface Example {
        readonly description: string;
        readonly own: readonly string[];
        readonly layer: readonly string[];
        readonly expected: readonly string[];
      }
      const EXAMPLES: readonly Example[] = [
        {
          description: 'keeps sorted entries sorted beside an entry of the project',
          own: ['@types/bun', '@typescript/typescript6', 'oxfmt'],
          layer: ['@types/bun', 'oxc-parser', 'oxfmt'],
          expected: ['@types/bun', '@typescript/typescript6', 'oxc-parser', 'oxfmt'],
        },
        {
          description: 'follows the layer when the entries of the project are not sorted',
          own: ['zod', 'a', 'b', 'd'],
          layer: ['a', 'c', 'd'],
          expected: ['zod', 'a', 'c', 'b', 'd'],
        },
        {
          description: 'follows the layer when its own entries are not sorted',
          own: ['b', 'c'],
          layer: ['b', 'a'],
          expected: ['b', 'a', 'c'],
        },
      ];
      function entriesOf(names: readonly string[]): string {
        return JSON.stringify({
          devDependencies: Object.fromEntries(names.map((name) => [name, '1.0.0'])),
        });
      }
      for (const { description, own, layer, expected } of EXAMPLES) {
        it(description, () => {
          const objects = { fields: [], objects: ['devDependencies'] };
          const merged = mergeJson(entriesOf(layer), entriesOf(own), objects, [], 'package.json');
          expect(merged.kind === 'merged' ? merged.text : merged.message).toBe(
            `${JSON.stringify(JSON.parse(entriesOf(expected)), undefined, 2)}\n`,
          );
        });
      }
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

  describe('mergeJsonLists()', () => {
    const layer = '{ "extends": ["./base.json", "./react.json"] }';

    interface Example {
      readonly description: string;
      readonly input: string;
      readonly expected: string;
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'adds an item beside the last one, and keeps comments and trailing commas',
        input: '{\n  "extends": ["./base.json"],\n  // Why.\n  "rules": {},\n}\n',
        expected:
          '{\n  "extends": ["./base.json", "./react.json"],\n  // Why.\n  "rules": {},\n}\n',
      },
      {
        description: 'adds an item on a line of its own to a list with one on each line',
        input: '{\n  "extends": [\n    "./own.json",\n    "./base.json"\n  ]\n}\n',
        expected:
          '{\n  "extends": [\n    "./own.json",\n    "./base.json",\n    "./react.json"\n  ]\n}\n',
      },
      {
        description: 'keeps the comment behind the last item, and its trailing comma',
        input: '{\n  "extends": [\n    "./base.json", // Why, and how.\n  ]\n}\n',
        expected:
          '{\n  "extends": [\n    "./base.json", // Why, and how.\n    "./react.json",\n  ]\n}\n',
      },
      {
        description: 'keeps the comment behind the last item without a trailing comma',
        input: '{\n  "extends": [\n    "./base.json" // Why, and how.\n  ]\n}\n',
        expected:
          '{\n  "extends": [\n    "./base.json", // Why, and how.\n    "./react.json"\n  ]\n}\n',
      },
      {
        description: 'adds every item to an empty list',
        input: '{ "extends": [] }\n',
        expected: '{ "extends": ["./base.json", "./react.json"] }\n',
      },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const merged = mergeJsonLists(layer, input, ['extends'], '.oxlintrc.json');
        expect(merged.kind === 'merged' ? merged.text : merged.message).toBe(expected);
      });
    }

    it('names the items added, and keeps the text of a list that has them all', () => {
      const added = mergeJsonLists(layer, '{ "extends": ["./base.json"] }', ['extends'], 'x.json');
      expect(added.kind === 'merged' ? added.changed : []).toEqual(['extends[./react.json]']);
      const text = '{"extends":["./react.json","./own.json","./base.json"]}';
      expect(mergeJsonLists(layer, text, ['extends'], 'x.json')).toEqual({
        kind: 'merged',
        text,
        changed: [],
      });
    });

    interface InvalidExample {
      readonly description: string;
      readonly layer: string;
      readonly input: string;
      readonly expected: string;
    }
    const INVALID_EXAMPLES: readonly InvalidExample[] = [
      {
        description: 'reports a project without the list',
        layer,
        input: '{}',
        expected:
          'x.json must be valid JSON with a list named extends, to which the layers add ./base.json.',
      },
      {
        description: 'reports a project whose value is no list',
        layer,
        input: '{ "extends": "./base.json" }',
        expected:
          'x.json must be valid JSON with a list named extends, to which the layers add ./base.json.',
      },
      {
        description: 'reports a project that is not valid JSON',
        layer,
        input: '{ "extends": ["./base.json"]',
        expected:
          'x.json must be valid JSON with a list named extends, to which the layers add ./base.json.',
      },
      {
        description: 'reports a layer without the list',
        layer: '{}',
        input: '{ "extends": [] }',
        expected: "The layer's x.json has no extends list of texts.",
      },
    ];
    for (const { description, layer: own, input, expected } of INVALID_EXAMPLES) {
      it(description, () => {
        const merged = mergeJsonLists(own, input, ['extends'], 'x.json');
        expect(merged).toEqual({ kind: 'problem', message: expected });
      });
    }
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
