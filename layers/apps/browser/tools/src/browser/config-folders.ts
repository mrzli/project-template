// Copied from mrzli/project-template by its sync. Edit it there.
import { dirname, join } from 'node:path';

import type { Step, StepEnd } from '../bootstrap';

// What configFolders uses of the outside world.
export interface ConfigFoldersEffects {
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
  // Runs a step and returns its standard output.
  readonly runStepCaptured: (step: Step) => Promise<StepEnd>;
}

// The folders of the project, relative to it and sorted, that hold a file named
// fileName, such as playwright.config.ts, among the files that Git tracks or
// would track, so that there is no list of apps to maintain. Or the problem.
export async function configFolders(
  projectFolder: string,
  fileName: string,
  effects: ConfigFoldersEffects,
): Promise<readonly string[] | string> {
  const { problem, stdout } = await effects.runStepCaptured({
    name: 'git ls-files',
    cwd: projectFolder,
    argv: [
      'git',
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      `:(glob)**/${fileName}`,
    ],
  });
  if (problem !== undefined) {
    return problem;
  }
  const folders: string[] = [];
  // Git lists a file with a merge conflict more than once.
  for (const path of new Set(stdout.split('\0').filter((listed) => listed !== ''))) {
    // Git also lists a tracked file that the checkout has deleted.
    if ((await effects.readText(join(projectFolder, path))) !== undefined) {
      folders.push(dirname(path));
    }
  }
  return folders.toSorted();
}
