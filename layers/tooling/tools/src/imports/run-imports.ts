// Copied from mrzli/project-template by its sync. Edit it there.
import { type CheckImportsEffects, checkImports } from './check-imports';

// The command of main.ts.

export interface ImportsEffects extends CheckImportsEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

// Checks the imports of the project in projectFolder and reports the result.
// Returns the exit code: 0 when it succeeded and 1 when it failed.
export async function runImports(projectFolder: string, effects: ImportsEffects): Promise<number> {
  const { files, problems } = await checkImports(projectFolder, effects);
  if (problems.length > 0) {
    problems.forEach(effects.err);
    return 1;
  }
  effects.out(`Checked the imports of ${String(files)} files.`);
  return 0;
}
