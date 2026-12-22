import { basename } from 'node:path';

import {
  findCheckout,
  linkWorkspaceLibraries,
  type ProgramEnd,
  type Step,
  type WorkspaceLinkEffects,
} from './bootstrap';
import { TOOLING_PACKAGE } from './layers';

// The packages outside a project's tools/: the one at its root and those of its
// Bun workspace, which share one lockfile at the root. The project's own verify
// installs them from that lockfile, so a command that changes a package.json
// among them installs them first, which brings the lockfile in line.

// The lockfile, relative to the project.
export const ROOT_LOCKFILE = 'bun.lock';

// What installRootPackages uses of the outside world.
export interface RootPackagesEffects extends WorkspaceLinkEffects {
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
}

// Whether the files at paths, relative to a project, that a command writes
// include a package.json outside tools/, so that the packages need an install.
export function changesRootPackages(paths: readonly string[]): boolean {
  return paths.some((path) => basename(path) === 'package.json' && path !== TOOLING_PACKAGE);
}

// Installs the packages of a project that create or add wrote, as
// installRootPackages does, with the libraries where the project's own bin/dev
// finds them.
export async function installNewRootPackages(
  projectFolder: string,
  bun: string,
  effects: RootPackagesEffects,
): Promise<string | undefined> {
  const checkout = await findCheckout(projectFolder, effects.runStepCaptured);
  return checkout.kind === 'problem'
    ? checkout.message
    : installRootPackages(projectFolder, checkout.ownerFolder, bun, effects);
}

// Links the libraries of the project's packages outside tools/ and installs
// the packages with bun, which writes the lockfile. ownerFolder holds the
// libraries. The project is a Git repository. Returns what went wrong, or
// undefined.
export async function installRootPackages(
  projectFolder: string,
  ownerFolder: string,
  bun: string,
  effects: RootPackagesEffects,
): Promise<string | undefined> {
  const unlinked = await linkWorkspaceLibraries(projectFolder, ownerFolder, effects);
  if (unlinked !== undefined) {
    return `could not link the libraries: ${unlinked}`;
  }
  const install = await effects.runStep({
    name: 'bun install at the root',
    cwd: projectFolder,
    argv: [bun, 'install'],
  });
  return install.problem === undefined
    ? undefined
    : `bun install in ${projectFolder} failed: ${install.problem}`;
}
