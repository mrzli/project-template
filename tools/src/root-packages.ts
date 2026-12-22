import { basename } from 'node:path';

import {
  findCheckout,
  installWorkspace,
  isRecord,
  type WorkspaceInstallEffects,
} from './bootstrap';

// The packages outside a project's tools/: the one at its root and those of its
// Bun workspace, which share one lockfile at the root. The project's own verify
// installs them from that lockfile, so a command that changes a package.json
// among them installs them first, which brings the lockfile in line.

// The lockfile, relative to the project.
export const ROOT_LOCKFILE = 'bun.lock';

// Whether the files at paths, relative to a project, that a command writes or
// removes include a package.json outside tools/, so that the packages need an
// install.
export function changesRootPackages(paths: readonly string[]): boolean {
  return paths.some((path) => basename(path) === 'package.json' && !path.startsWith('tools/'));
}

// The problem with the top-level catalog in the text of a root package.json,
// after the file's name, or undefined when it has none or Bun can use it. Bun
// refuses a catalog without a workspaces field, and ignores a top-level one
// beside a catalog inside workspaces.
export function catalogProblem(text: string): string | undefined {
  const json: unknown = JSON.parse(text);
  if (!isRecord(json) || !('catalog' in json)) {
    return undefined;
  }
  const { workspaces } = json;
  if (workspaces === undefined) {
    return 'gets a catalog of versions from the layers, which Bun allows only with a workspaces list. Add one first, such as "workspaces": ["libs/*"]';
  }
  return isRecord(workspaces) && ('catalog' in workspaces || 'catalogs' in workspaces)
    ? 'gets a top-level catalog of versions from the layers, which Bun ignores beside a catalog inside workspaces. Move that one to the top level first'
    : undefined;
}

// Installs the packages of a project that create or add wrote, as the
// bootstrap's installWorkspace does, with the libraries where the project's own
// bin/dev finds them. It writes the lockfile. Returns what went wrong, or
// undefined.
export async function installNewRootPackages(
  projectFolder: string,
  bun: string,
  effects: WorkspaceInstallEffects,
): Promise<string | undefined> {
  const checkout = await findCheckout(projectFolder, effects.runStepCaptured);
  return checkout.kind === 'problem'
    ? checkout.message
    : installWorkspace(projectFolder, checkout.ownerFolder, bun, 'update', effects);
}
