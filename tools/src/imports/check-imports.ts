// Copied from mrzli/project-template by its sync. Edit it there.
import { join } from 'node:path';

import type { Step, StepEnd } from '../bootstrap';
import { findImports } from './find-imports';
import { importProblem } from './import-problem';

// The check of the import paths of a project folder. It needs only the files'
// text and the folders, no installed packages of the code that it reads.

// The folders whose files may import any file directly.
const freeFolders = ['test', 'stories'];

// What the check uses of the outside world.
export interface CheckImportsEffects {
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
  // Runs a step and returns its standard output.
  readonly runStepCaptured: (step: Step) => Promise<StepEnd>;
}

// What a check found.
export interface ImportCheck {
  // How many files it checked.
  readonly files: number;
  // The problems, as lines to show, such as "src/a.ts:3: …", none when every
  // import follows the rule.
  readonly problems: readonly string[];
}

// Checks the relative imports of the TypeScript files below a folder src/ in
// projectFolder, except those below test/ or stories/. It takes the files that
// Git lists there: tracked and untracked, not ignored and not deleted.
export async function checkImports(
  projectFolder: string,
  effects: CheckImportsEffects,
): Promise<ImportCheck> {
  const listed = await listFiles(projectFolder, ['--cached', '--others'], effects);
  // Git also lists a tracked file that the checkout has deleted.
  const deleted = await listFiles(projectFolder, ['--deleted'], effects);
  const problem = listed.problem ?? deleted.problem;
  if (problem !== undefined) {
    return { files: 0, problems: [problem] };
  }
  const gone = new Set(deleted.files);
  // Git lists a file with a merge conflict more than once.
  const files = new Set(listed.files.filter((path) => !gone.has(path)));
  const sources = [...files].filter(isCheckedFile).toSorted();
  const problems: string[] = [];
  for (const path of sources) {
    problems.push(...(await fileProblems(projectFolder, path, files, effects)));
  }
  return { files: sources.length, problems };
}

// Whether the check reads the imports of the file at path, relative to the
// project.
export function isCheckedFile(path: string): boolean {
  const folders = path.split('/').slice(0, -1);
  return (
    /\.[cm]?tsx?$/.test(path) &&
    folders.includes('src') &&
    !folders.some((folder) => freeFolders.includes(folder))
  );
}

async function fileProblems(
  projectFolder: string,
  path: string,
  files: ReadonlySet<string>,
  effects: CheckImportsEffects,
): Promise<readonly string[]> {
  const text = await effects.readText(join(projectFolder, path));
  if (text === undefined) {
    return [`${path}: The file is missing.`];
  }
  const found = findImports(path, text);
  if (found.kind === 'problem') {
    return [`${path}:${found.line}: Cannot parse the file: ${found.message}`];
  }
  return found.imports.flatMap(({ specifier, line }) => {
    const problem = importProblem(path, specifier, files);
    return problem === undefined ? [] : [`${path}:${line}: ${problem}`];
  });
}

// The files that Git lists in the folder with the options, relative to it,
// without the ignored ones.
async function listFiles(
  folder: string,
  options: readonly string[],
  effects: CheckImportsEffects,
): Promise<{ readonly problem: string | undefined; readonly files: readonly string[] }> {
  const { problem, stdout } = await effects.runStepCaptured({
    name: 'git ls-files',
    cwd: folder,
    argv: ['git', 'ls-files', '-z', ...options, '--exclude-standard'],
  });
  return { problem, files: stdout.split('\0').filter((path) => path !== '') };
}
