// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';

import {
  type CheckImportsEffects,
  checkImports,
  isCheckedFile,
} from '../../src/imports/check-imports';

// Effects for a project at /project with the files in texts, and those in
// deleted, which Git still lists.
function effects(
  texts: Readonly<Record<string, string>>,
  deleted: readonly string[],
): CheckImportsEffects {
  const byPath = new Map(
    Object.entries(texts).map(([path, text]) => [join('/project', path), text] as const),
  );
  return {
    readText: (path) => Promise.resolve(byPath.get(path)),
    runStepCaptured: (step) => {
      const listed = step.argv.includes('--deleted')
        ? deleted
        : [...Object.keys(texts), ...deleted];
      return Promise.resolve({
        problem: undefined,
        stdout: listed.map((path) => `${path}\0`).join(''),
      });
    },
  };
}

describe('check-imports', () => {
  describe('checkImports()', () => {
    it('reports each problem with its file and line', async () => {
      const project = effects(
        {
          'src/main.ts': "import './scan';\nimport './scan/scan';",
          'src/scan/index.ts': "export { a } from './scan';",
          'src/scan/scan.ts': 'export const a = 1;',
          'src/broken.ts': 'const = ;',
          'vite.config.ts': "import './src/scan/scan';",
        },
        [],
      );

      const actual = await checkImports('/project', project);

      expect(actual.files).toBe(4);
      expect(actual.problems).toEqual([
        expect.stringContaining('src/broken.ts:1: Cannot parse the file: '),
        `src/main.ts:2: './scan/scan' goes inside the unit src/scan/. Import the folder, not what is inside it.`,
      ]);
    });

    it('takes a deleted file as missing', async () => {
      const project = effects({ 'src/main.ts': "import './a/b';", 'src/a/b/index.ts': '' }, [
        'src/a/index.ts',
      ]);

      const actual = await checkImports('/project', project);

      expect(actual.problems).toEqual([]);
    });

    it('reports a failure of Git', async () => {
      const project: CheckImportsEffects = {
        readText: () => Promise.resolve(undefined),
        runStepCaptured: () => Promise.resolve({ problem: 'exit status 128', stdout: '' }),
      };

      const actual = await checkImports('/project', project);

      expect(actual).toEqual({ files: 0, problems: ['exit status 128'] });
    });
  });

  describe('isCheckedFile()', () => {
    interface Example {
      readonly description: string;
      readonly input: string;
      readonly expected: boolean;
    }
    const EXAMPLES: readonly Example[] = [
      { description: 'a file below src/', input: 'libs/a/src/b.ts', expected: true },
      { description: 'a .tsx file', input: 'src/b.tsx', expected: true },
      { description: 'an .mts file', input: 'tools/src/a/b.mts', expected: true },
      { description: 'a .cts file', input: 'src/b.cts', expected: true },
      { description: 'a file outside src/', input: 'libs/a/vite.config.ts', expected: false },
      { description: 'a file named src', input: 'libs/src.ts', expected: false },
      { description: 'a file below test/', input: 'src/test/a.ts', expected: false },
      { description: 'a file below stories/', input: 'libs/a/stories/src/a.ts', expected: false },
      { description: 'a file that is not TypeScript', input: 'src/a.js', expected: false },
    ];
    for (const { description, input, expected } of EXAMPLES) {
      it(description, () => {
        const actual = isCheckedFile(input);

        expect(actual).toBe(expected);
      });
    }
  });
});
