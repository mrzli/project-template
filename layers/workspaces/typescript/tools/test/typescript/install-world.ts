// Copied from mrzli/project-template by its sync. Edit it there.
import type { Step } from '../../src/bootstrap';
import type { InstallEffects } from '../../src/typescript/packages';

export interface InstallWorld {
  // How bun install goes wrong.
  readonly installProblem?: string;
  // Whether the library that a package links exists, which it does when left
  // out.
  readonly libraryExists?: boolean;
}

const manifests: Readonly<Record<string, string>> = {
  '/p/me/app/package.json': '{ "workspaces": ["libs/*"] }',
  '/p/me/app/libs/a/package.json':
    '{ "dependencies": { "@mrzli-jslib/text": "link:.links/mrzli-jslib/text" } }',
};

// Fake effects for a workspace in /p/me/app with one package, which links a
// library. They record the links made and the programs run.
export function worldOf(world: InstallWorld) {
  const done: string[] = [];
  const effects: InstallEffects = {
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
