// Copied from mrzli/project-template by its sync. Edit it there.
import type { Step, WorkspaceInstallEffects } from '../../src/bootstrap';

export interface InstallWorld {
  // How bun install goes wrong.
  readonly installProblem?: string;
  // Whether the library that a package links exists, which it does when left
  // out.
  readonly libraryExists?: boolean;
  // The name of the workspace's package, the one of its folder when left out.
  readonly packageName?: string;
}

function manifestsOf(packageName: string): Readonly<Record<string, string>> {
  return {
    '/p/me/app/package.json': '{ "workspaces": ["libs/*"] }',
    '/p/me/app/libs/a/package.json': JSON.stringify({
      name: packageName,
      dependencies: { '@mrzli-jslib/text': 'link:.links/mrzli-jslib/text' },
    }),
  };
}

// Fake effects for a workspace in /p/me/app with one package, which links a
// library. They record the links made and the programs run.
export function worldOf(world: InstallWorld) {
  const done: string[] = [];
  const manifests = manifestsOf(world.packageName ?? '@app/a');
  const effects: WorkspaceInstallEffects = {
    link: {
      pathExists: (path) =>
        Promise.resolve(!path.includes('/.links/') && world.libraryExists !== false),
      readLink: () => Promise.resolve(undefined),
      listFolder: () => Promise.resolve(undefined),
      replaceLink: (path, target) => {
        done.push(`link ${path} ${target}`);
        return Promise.resolve();
      },
      removeLink: () => Promise.reject(new Error('no link to remove')),
      removeEmptyFolder: () => Promise.reject(new Error('no folder to remove')),
    },
    readText: (path) => Promise.resolve(manifests[path]),
    runStep: (step: Step) => {
      done.push(`${step.cwd}: ${step.argv.join(' ')}`);
      return Promise.resolve({ problem: world.installProblem });
    },
    runStepCaptured: (step: Step) =>
      Promise.resolve({
        problem: undefined,
        stdout:
          step.name === 'git ls-files' ? 'package.json\0libs/a/package.json\0' : '/p/me/app/.git\n',
      }),
  };
  return { done, effects };
}
