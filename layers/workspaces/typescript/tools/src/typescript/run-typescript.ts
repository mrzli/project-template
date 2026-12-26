// Copied from mrzli/project-template by its sync. Edit it there.
import type { WorkspaceInstallEffects } from '../bootstrap';
import { checkPackageNames } from './package-names';
import { installPackages } from './packages';
import { checkTypes, type TypeCheckEffects } from './type-check';

// The commands of main.ts.

// What the commands take from the process.
export interface TypeScriptPlaces {
  // The project's folder, with no symbolic link in its path.
  readonly projectFolder: string;
  // The Bun that runs this process.
  readonly bun: string;
  // How many configurations are checked side by side.
  readonly typeChecksAtOnce: number;
}

export interface TypeScriptEffects extends WorkspaceInstallEffects, TypeCheckEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

const usage =
  'Usage: bun tools/src/typescript/main.ts install [--frozen-lockfile] | type-check | package-names';

// Runs the command that the words name. Returns the exit code: 0 when it
// succeeded, 1 when it failed, and 2 for words that are no command.
export async function runTypeScript(
  words: readonly string[],
  places: TypeScriptPlaces,
  effects: TypeScriptEffects,
): Promise<number> {
  const problems = await problemsOf(words.join(' '), places, effects);
  if (problems === undefined) {
    effects.err(usage);
    return 2;
  }
  problems.forEach(effects.err);
  return problems.length === 0 ? 0 : 1;
}

// The problems of the command, or undefined when there is no such command.
async function problemsOf(
  command: string,
  places: TypeScriptPlaces,
  effects: TypeScriptEffects,
): Promise<readonly string[] | undefined> {
  const { projectFolder, bun, typeChecksAtOnce } = places;
  switch (command) {
    case 'install': {
      return installPackages(projectFolder, bun, 'update', effects);
    }
    case 'install --frozen-lockfile': {
      return installPackages(projectFolder, bun, 'frozen', effects);
    }
    case 'type-check': {
      const checked = await checkTypes(projectFolder, typeChecksAtOnce, effects);
      if (checked.problems.length === 0) {
        effects.out(
          `Checked ${String(checked.files)} files with ${String(checked.configs)} configurations.`,
        );
      }
      return checked.problems;
    }
    case 'package-names': {
      const checked = await checkPackageNames(projectFolder, effects);
      if (checked.problems.length === 0) {
        effects.out(`Checked the names of the packages in libs/: ${String(checked.packages)}.`);
      }
      return checked.problems;
    }
    default: {
      return undefined;
    }
  }
}
