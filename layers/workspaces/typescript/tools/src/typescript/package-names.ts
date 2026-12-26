// Copied from mrzli/project-template by its sync. Edit it there.
import { join } from 'node:path';

import { isRecord, type WorkspaceFindEffects, workspacePackageFolders } from '../bootstrap';

// The check of the names of the workspace's packages in libs/: each is, without
// its scope, the package's whole path below libs/, joined with hyphens.

const libsPrefix = 'libs/';

// A package of the workspace, as the check sees it.
export interface NamedPackage {
  // Its folder, relative to the project's root.
  readonly folder: string;
  // The name in its package.json, or undefined when it has none.
  readonly name: string | undefined;
}

// What a check of the names found.
export interface PackageNamesResult {
  // How many packages in libs/ it read.
  readonly packages: number;
  // The problems, as lines to show, none when every name fits.
  readonly problems: readonly string[];
}

// Checks the names of the packages in libs/ of the workspace in projectFolder.
export async function checkPackageNames(
  projectFolder: string,
  effects: WorkspaceFindEffects,
): Promise<PackageNamesResult> {
  const found = await workspacePackageFolders(projectFolder, effects);
  if (found.kind === 'problem') {
    return { packages: 0, problems: [found.problem] };
  }
  const folders = found.folders.filter((folder) => folder.startsWith(libsPrefix));
  const read = await Promise.all(
    folders.map((folder) => readPackage(projectFolder, folder, effects)),
  );
  return {
    packages: folders.length,
    problems: [
      ...read.filter((result) => typeof result === 'string'),
      ...misnamedPackages(read.filter((result) => typeof result !== 'string')),
    ],
  };
}

// The lines that report the packages in libs/ whose name, without its scope,
// is not their path below libs/ joined with hyphens. Packages elsewhere may
// have any name.
export function misnamedPackages(packages: readonly NamedPackage[]): readonly string[] {
  return packages
    .filter(({ folder }) => folder.startsWith(libsPrefix))
    .flatMap(({ folder, name }) => {
      const expected = folder.slice(libsPrefix.length).replaceAll('/', '-');
      if (name?.replace(/^@[^/]*\//, '') === expected) {
        return [];
      }
      const has = name === undefined ? 'has no name' : `names the package "${name}"`;
      return [`${folder}/package.json ${has}. Its name without the scope must be "${expected}".`];
    });
}

// The package in the folder, or the problem of a package.json that cannot be
// read.
async function readPackage(
  projectFolder: string,
  folder: string,
  effects: WorkspaceFindEffects,
): Promise<NamedPackage | string> {
  const path = `${folder}/package.json`;
  const text = await effects.readText(join(projectFolder, path));
  let manifest: unknown;
  try {
    manifest = JSON.parse(text ?? '');
  } catch {
    return `${path} is not valid JSON`;
  }
  const name = isRecord(manifest) ? manifest['name'] : undefined;
  return { folder, name: typeof name === 'string' ? name : undefined };
}
