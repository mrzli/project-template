// Copied from mrzli/project-template by its sync. Edit it there.
import {
  findCheckout,
  linkWorkspaceLibraries,
  type Step,
  type WorkspaceLinkEffects,
} from '../bootstrap';

// The install of the packages of the project's workspace, at its root.

// How an install treats bun.lock: frozen fails when it does not fit the
// package.json files, and update writes it.
export const LOCKFILE_MODES = ['frozen', 'update'] as const;
export type LockfileMode = (typeof LOCKFILE_MODES)[number];

// What the install uses of the outside world.
export interface InstallEffects extends WorkspaceLinkEffects {
  // Runs a step with its output on the terminal, and returns its problem, or
  // undefined when it succeeded.
  readonly runStep: (step: Step) => Promise<{ readonly problem: string | undefined }>;
}

// Links the @mrzli-jslib libraries of the root package and of each package of
// its workspace, from beside the project's owner folder, then installs the
// packages with bun. Returns the problems, none when it succeeded.
export async function installPackages(
  projectFolder: string,
  bun: string,
  lockfile: LockfileMode,
  effects: InstallEffects,
): Promise<readonly string[]> {
  const checkout = await findCheckout(projectFolder, effects.runStepCaptured);
  if (checkout.kind === 'problem') {
    return [checkout.message];
  }
  const unlinked = await linkWorkspaceLibraries(projectFolder, checkout.ownerFolder, effects);
  if (unlinked !== undefined) {
    return [`Could not link the libraries: ${unlinked}`];
  }
  const { problem } = await effects.runStep({
    name: 'bun install',
    cwd: projectFolder,
    argv: [bun, 'install', ...(lockfile === 'frozen' ? ['--frozen-lockfile'] : [])],
  });
  if (problem === undefined) {
    return [];
  }
  return [
    `bun install failed: ${problem}`,
    ...(lockfile === 'frozen'
      ? [
          'After a change to a package.json, run "bun tools/src/typescript/main.ts install", which updates bun.lock, and commit it.',
        ]
      : []),
  ];
}
