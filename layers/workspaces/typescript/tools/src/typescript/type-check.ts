// Copied from mrzli/project-template by its sync. Edit it there.
import { isAbsolute, join, relative } from 'node:path';

import type { Step } from '../bootstrap';

// The type check of every package: it runs the compiler for each tsconfig.json
// that Git lists outside tools/, which has a check of its own, and finds the
// TypeScript files that none of them covers. So no list of packages is needed.

const configName = 'tsconfig.json';

// What the type check uses of the outside world.
export interface TypeCheckEffects {
  // Runs a step and returns its standard output, and its problem or undefined
  // when it succeeded.
  readonly runStepCaptured: (
    step: Step,
  ) => Promise<{ readonly problem: string | undefined; readonly stdout: string }>;
}

// What a type check found.
export interface TypeCheckResult {
  // How many configurations it ran.
  readonly configs: number;
  // How many of the project's TypeScript files they cover.
  readonly files: number;
  // The problems, as lines to show, none when every file has the right types.
  readonly problems: readonly string[];
}

// Checks the types of the project in projectFolder, a real path, with atOnce
// configurations side by side.
export async function checkTypes(
  projectFolder: string,
  atOnce: number,
  effects: TypeCheckEffects,
): Promise<TypeCheckResult> {
  const listed = await listFiles(projectFolder, ['--cached', '--others'], effects);
  // Git also lists a tracked file that the checkout has deleted.
  const deleted = await listFiles(projectFolder, ['--deleted'], effects);
  const problem = listed.problem ?? deleted.problem;
  if (problem !== undefined) {
    return { configs: 0, files: 0, problems: [problem] };
  }
  const { configs, sources } = typeScriptFiles(listed.files, new Set(deleted.files));
  const runs = await mapAtOnce(configs, atOnce, async (config) => {
    const end = await effects.runStepCaptured({
      name: config,
      cwd: projectFolder,
      argv: [
        join(projectFolder, 'node_modules/.bin/tsc'),
        '--noEmit',
        '--listFiles',
        '--pretty',
        'false',
        '-p',
        config,
      ],
    });
    return { problem: end.problem, ...readOutput(end.stdout, projectFolder) };
  });
  const covered = new Set(runs.flatMap(({ files }) => files));
  const failed = runs.filter((run) => run.problem !== undefined);
  // A compiler that lists no file did not run, or could not read its
  // configuration, so what it covers is unknown.
  const known = failed.every(({ files }) => files.length > 0);
  const uncovered = known ? sources.filter((path) => !covered.has(path)) : [];
  const failures = failed.map((run) => run.problem).filter((text) => text !== undefined);
  // Each configuration that reads a file reports its errors, so once is enough.
  const diagnostics = new Set(failed.flatMap((run) => run.diagnostics));
  return {
    configs: configs.length,
    files: sources.filter((path) => covered.has(path)).length,
    problems: [
      ...diagnostics,
      ...failures,
      ...uncovered.map(
        (path) => `${path} is in no tsconfig.json, so nothing checks its types. Add it to one.`,
      ),
    ],
  };
}

// The files that Git lists in the folder with the options, relative to it,
// without the ignored ones.
async function listFiles(
  folder: string,
  options: readonly string[],
  effects: TypeCheckEffects,
): Promise<{ readonly problem: string | undefined; readonly files: readonly string[] }> {
  const { problem, stdout } = await effects.runStepCaptured({
    name: 'git ls-files',
    cwd: folder,
    argv: ['git', 'ls-files', '-z', ...options, '--exclude-standard'],
  });
  return { problem, files: stdout.split('\0').filter((path) => path !== '') };
}

// The configurations and the TypeScript files among the files that Git lists,
// without the deleted ones and those in tools/.
export function typeScriptFiles(
  listed: readonly string[],
  deleted: ReadonlySet<string>,
): { readonly configs: readonly string[]; readonly sources: readonly string[] } {
  const present = [...new Set(listed)].filter(
    (path) => !deleted.has(path) && !path.startsWith('tools/'),
  );
  return {
    configs: present.filter((path) => path === configName || path.endsWith(`/${configName}`)),
    sources: present.filter((path) => /\.[cm]?tsx?$/.test(path)),
  };
}

// The compiler's output with --listFiles, apart: the project's files that it
// read, relative to projectFolder, and its diagnostics, each with the indented
// lines that belong to it. It gives a file it read as an absolute path alone on
// a line, and starts a diagnostic with a path relative to the folder it runs in.
export function readOutput(
  output: string,
  projectFolder: string,
): { readonly files: readonly string[]; readonly diagnostics: readonly string[] } {
  const lines = output.split(/\r?\n(?! )/).filter((line) => line !== '');
  return {
    files: lines.filter((line) => isAbsolute(line)).map((line) => relative(projectFolder, line)),
    diagnostics: lines.filter((line) => !isAbsolute(line)),
  };
}

// The results of run for each item, in the items' order, with at most atOnce
// of them running at a time.
async function mapAtOnce<TItem, TResult>(
  items: readonly TItem[],
  atOnce: number,
  run: (item: TItem) => Promise<TResult>,
): Promise<readonly TResult[]> {
  const results: TResult[] = [];
  // The workers take their items from one iterator, so each item runs once.
  const left = items.entries();
  async function work(): Promise<void> {
    for (const [index, item] of left) {
      results[index] = await run(item);
    }
  }
  await Promise.all(Array.from({ length: atOnce }, work));
  return results;
}
