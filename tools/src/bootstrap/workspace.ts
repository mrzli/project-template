// Copied from mrzli/project-template by its sync. Edit it there.
import { dirname, isAbsolute, join, normalize } from 'node:path';

import { isRecord } from './is-record';
import { type LinkEffects, linkManifestLibraries } from './links';
import type { ProgramEnd, Step, StepEnd } from './steps';

// The links to the libraries and the install for a Bun workspace: a root
// package and the packages that its workspaces field lists. link: in a
// package.json is relative to that package, so each package has a folder of
// links of its own.

const manifestName = 'package.json';

// What workspacePackageFolders uses of the outside world.
export interface WorkspaceFindEffects {
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
  // Runs a step and returns its standard output.
  readonly runStepCaptured: (step: Step) => Promise<StepEnd>;
}

export const WORKSPACE_PACKAGES_KINDS = ['found', 'problem'] as const;
export type WorkspacePackagesKind = (typeof WORKSPACE_PACKAGES_KINDS)[number];

export interface WorkspacePackagesBase {
  readonly kind: WorkspacePackagesKind;
}

// The folders of the packages, sorted, relative to the root package, without
// the root itself unless a pattern matches it. None when the root has no
// workspace.
export interface WorkspacePackagesFound extends WorkspacePackagesBase {
  readonly kind: 'found';
  readonly folders: readonly string[];
}

// The packages cannot be told, for the reason in problem.
export interface WorkspacePackagesProblem extends WorkspacePackagesBase {
  readonly kind: 'problem';
  readonly problem: string;
}

// How workspacePackageFolders ended.
export type WorkspacePackages = WorkspacePackagesFound | WorkspacePackagesProblem;

// Finds the packages that the workspaces field of the package.json in
// rootFolder, a folder of a Git repository, lists. They are found among the
// files that Git tracks or would track, so an ignored package is not one, and a
// pattern that is absolute or leaves the root folder is a problem.
export async function workspacePackageFolders(
  rootFolder: string,
  effects: WorkspaceFindEffects,
): Promise<WorkspacePackages> {
  const manifestPath = join(rootFolder, manifestName);
  const manifest = await effects.readText(manifestPath);
  if (manifest === undefined) {
    return { kind: 'problem', problem: missingManifest(rootFolder) };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(manifest);
  } catch {
    return { kind: 'problem', problem: `${manifestPath} is not valid JSON` };
  }
  if (!isRecord(parsed)) {
    return { kind: 'problem', problem: `${manifestPath} is not an object` };
  }
  const patterns = workspacePatterns(parsed);
  if (patterns.length === 0) {
    return { kind: 'found', folders: [] };
  }
  const outside = patterns.find((pattern) => leavesRoot(plainPattern(pattern)));
  if (outside !== undefined) {
    return {
      kind: 'problem',
      problem: `the workspaces pattern ${outside} in ${rootFolder}/${manifestName} is not a path inside the project, relative to it`,
    };
  }
  const listed = await effects.runStepCaptured({
    name: 'git ls-files',
    cwd: rootFolder,
    argv: [
      'git',
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      `:(glob)**/${manifestName}`,
    ],
  });
  if (listed.problem !== undefined) {
    return { kind: 'problem', problem: listed.problem };
  }
  const tracked = new Set(
    listed.stdout
      .split('\0')
      .filter((path) => path !== '')
      .map((path) => dirname(path)),
  );
  const folders: string[] = [];
  for (const folder of workspaceFolders(patterns, [...tracked].toSorted())) {
    // Git also lists a tracked file that the checkout has deleted.
    if ((await effects.readText(join(rootFolder, folder, manifestName))) !== undefined) {
      folders.push(folder);
    }
  }
  return { kind: 'found', folders };
}

// What linkWorkspaceLibraries uses of the outside world.
export interface WorkspaceLinkEffects extends WorkspaceFindEffects {
  readonly link: LinkEffects;
}

// Links the libraries of the root package in rootFolder, a folder of a Git
// repository, and of each package of its workspace, as linkManifestLibraries
// does for one package. bun install needs the links first. Returns the problem
// of the first package that cannot be linked, which leaves the links of those
// before it, or undefined. workspacePackageFolders finds the packages, after
// the root is linked, and its problem is one too.
export async function linkWorkspaceLibraries(
  rootFolder: string,
  ownerFolder: string,
  effects: WorkspaceLinkEffects,
): Promise<string | undefined> {
  const root = await linkPackage(rootFolder, ownerFolder, effects);
  if (root !== undefined) {
    return root;
  }
  const packages = await workspacePackageFolders(rootFolder, effects);
  if (packages.kind === 'problem') {
    return packages.problem;
  }
  for (const folder of packages.folders) {
    const problem = await linkPackage(join(rootFolder, folder), ownerFolder, effects);
    if (problem !== undefined) {
      return `${folder}: ${problem}`;
    }
  }
  return undefined;
}

// How an install treats bun.lock: frozen fails when it does not fit the
// package.json files, and update writes it.
export const LOCKFILE_MODES = ['frozen', 'update'] as const;
export type LockfileMode = (typeof LOCKFILE_MODES)[number];

// What installWorkspace uses of the outside world.
export interface WorkspaceInstallEffects extends WorkspaceLinkEffects {
  // Runs a step with its output on the terminal, and returns its problem, or
  // undefined when it succeeded.
  readonly runStep: (step: Step) => Promise<Pick<ProgramEnd, 'problem'>>;
}

// Links the libraries as linkWorkspaceLibraries does, then installs the
// packages of the workspace in rootFolder with bun. Returns what went wrong, or
// undefined.
export async function installWorkspace(
  rootFolder: string,
  ownerFolder: string,
  bun: string,
  lockfile: LockfileMode,
  effects: WorkspaceInstallEffects,
): Promise<string | undefined> {
  const unlinked = await linkWorkspaceLibraries(rootFolder, ownerFolder, effects);
  if (unlinked !== undefined) {
    return `could not link the libraries: ${unlinked}`;
  }
  const { problem } = await effects.runStep({
    name: 'bun install at the root',
    cwd: rootFolder,
    argv: [bun, 'install', ...(lockfile === 'frozen' ? ['--frozen-lockfile'] : [])],
  });
  return problem === undefined ? undefined : `bun install in ${rootFolder} failed: ${problem}`;
}

// The patterns of a root package.json's workspaces field, which is a list, or
// an object with the list as packages. None when it has no workspace.
export function workspacePatterns(manifest: unknown): string[] {
  const workspaces = isRecord(manifest) ? manifest['workspaces'] : undefined;
  const patterns = isRecord(workspaces) ? workspaces['packages'] : workspaces;
  return Array.isArray(patterns) ? patterns.filter((pattern) => typeof pattern === 'string') : [];
}

// The folders, relative to the root package, that the patterns of its
// workspaces field make packages of the workspace, as Bun documents them: a
// pattern is a path or a glob, and one that starts with ! removes what the
// globs match, wherever it is in the list, but not a folder listed by its path.
// dir/** also matches dir itself, which Bun documents for !dir/** and does for
// both.
export function workspaceFolders(
  patterns: readonly string[],
  folders: readonly string[],
): string[] {
  const plain = patterns.map(plainPattern);
  const added = plain.filter((pattern) => !pattern.startsWith('!'));
  const removed = plain
    .filter((pattern) => pattern.startsWith('!'))
    .map((pattern) => pattern.slice(1));
  return folders.filter(
    (folder) =>
      added.includes(folder) || (matchesAny(added, folder) && !matchesAny(removed, folder)),
  );
}

// Links the libraries of the package in the folder. Returns the problem, or
// undefined.
async function linkPackage(
  folder: string,
  ownerFolder: string,
  effects: WorkspaceLinkEffects,
): Promise<string | undefined> {
  const manifest = await effects.readText(join(folder, manifestName));
  if (manifest === undefined) {
    return missingManifest(folder);
  }
  const linked = await linkManifestLibraries(folder, manifest, ownerFolder, effects.link);
  return linked.kind === 'problem' ? linked.problem : undefined;
}

function missingManifest(folder: string): string {
  return `${manifestName} is missing in ${folder}`;
}

// A pattern with its path normalized and without a trailing /, as Git gives the
// folders, and with its ! when it has one.
function plainPattern(pattern: string): string {
  const mark = pattern.startsWith('!') ? '!' : '';
  return `${mark}${normalize(pattern.slice(mark.length)).replace(/\/$/, '')}`;
}

// Whether a plain pattern is absolute or leads out of the root folder.
function leavesRoot(pattern: string): boolean {
  const path = pattern.replace(/^!/, '');
  return isAbsolute(path) || path === '..' || path.startsWith('../');
}

function matchesAny(patterns: readonly string[], folder: string): boolean {
  const below = '/**';
  return patterns
    .flatMap((pattern) =>
      pattern.endsWith(below) ? [pattern, pattern.slice(0, -below.length)] : [pattern],
    )
    .some((pattern) => new Bun.Glob(pattern).match(folder));
}
