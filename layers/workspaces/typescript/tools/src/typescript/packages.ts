// Copied from mrzli/project-template by its sync. Edit it there.
import {
  findCheckout,
  installWorkspace,
  type LockfileMode,
  type WorkspaceInstallEffects,
} from '../bootstrap';

// The install of the packages of the project's workspace, at its root.

// What to do when a frozen install fails because of the lockfile.
const frozenAdvice =
  'After a change to a package.json, run "bun tools/src/typescript/main.ts install", which updates bun.lock, and commit it.';

// Links the @mrzli-jslib libraries of the root package and of each package of
// its workspace, from beside the project's owner folder, then installs the
// packages with bun. Returns the problems, none when it succeeded.
export async function installPackages(
  projectFolder: string,
  bun: string,
  lockfile: LockfileMode,
  effects: WorkspaceInstallEffects,
): Promise<readonly string[]> {
  const checkout = await findCheckout(projectFolder, effects.runStepCaptured);
  if (checkout.kind === 'problem') {
    return [checkout.message];
  }
  const problem = await installWorkspace(
    projectFolder,
    checkout.ownerFolder,
    bun,
    lockfile,
    effects,
  );
  if (problem === undefined) {
    return [];
  }
  return lockfile === 'update' ? [problem] : [problem, frozenAdvice];
}
