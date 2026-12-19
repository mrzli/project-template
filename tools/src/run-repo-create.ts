import { dirname, join, resolve } from 'node:path';

import type { ProgramEnd, Step } from './bootstrap';
import type { PathKind } from './effects';
import { pathProblems, targetName, targetOwner } from './project-target';
import {
  hasOrigin,
  listRemotesStep,
  listRepositoriesStep,
  loginStep,
  pushCommand,
  remoteUrl,
  repoCreateSteps,
  repositoryExists,
  repositoryName,
  repositoryNames,
  type Visibility,
} from './repo';
import { shellWord } from './shell';

// bin/dev repo create <path> --visibility private|public --description <text>:
// creates the GitHub repository <owner>/<name> of an existing local project,
// owner and name from the last two folders of its path, with the GitHub CLI,
// and sets the project's origin remote to its SSH address. It clones and
// pushes nothing. It checks first and changes nothing when a check fails.
// create --repo runs createRepository, the part after the checks.

// What repo create uses of the outside world.
export interface RepoEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // What is at a path, following links.
  readonly pathKind: (path: string) => Promise<PathKind>;
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
  // Runs a step and returns its standard output, with its problem when it
  // failed.
  readonly runStepCaptured: (step: Step) => Promise<{
    readonly problem: string | undefined;
    readonly stdout: string;
  }>;
}

// The GitHub repository to create.
export interface RepoTarget {
  // The project's absolute path.
  readonly path: string;
  readonly visibility: Visibility;
  // The repository's description.
  readonly description: string;
}

// What repo create is asked to do.
export interface RepoCreateArgs {
  // The project, relative to the working folder.
  readonly path: string;
  readonly visibility: Visibility;
  readonly description: string;
}

// The problems that make the GitHub side refuse, as lines to show: the CLI is
// not logged in, or the owner has a repository of that name already. It only
// reads. cwd is a folder that exists.
export async function githubProblems(
  cwd: string,
  owner: string,
  name: string,
  effects: Pick<RepoEffects, 'runStepCaptured'>,
): Promise<string[]> {
  const login = await effects.runStepCaptured(loginStep(cwd));
  if (login.problem !== undefined) {
    return [`The GitHub CLI is not logged in: ${login.problem}`];
  }
  const listing = await effects.runStepCaptured(listRepositoriesStep(cwd, owner));
  if (listing.problem !== undefined) {
    return [listing.problem];
  }
  const names = repositoryNames(listing.stdout, owner);
  if (names.kind === 'problem') {
    return [names.message];
  }
  return repositoryExists(name, names.names)
    ? [`The GitHub repository ${repositoryName(owner, name)} exists already.`]
    : [];
}

// How createRepository ended.
export interface RepositoryEnd {
  // The exit code, 0 when the repository is created and origin is set.
  readonly status: number;
  // Whether the GitHub repository exists now, so that running repo create
  // again would be refused.
  readonly created: boolean;
}

// Creates the repository and sets the origin remote, reporting each step.
// Checks nothing.
export async function createRepository(
  target: RepoTarget,
  effects: Pick<RepoEffects, 'out' | 'err' | 'runStep'>,
): Promise<RepositoryEnd> {
  const owner = targetOwner(target.path);
  const name = targetName(target.path);
  const full = repositoryName(owner, name);
  const steps = repoCreateSteps(target.path, owner, name, target.visibility, target.description);
  effects.out(`== ${steps.create.name} ${full}`);
  const created = await effects.runStep(steps.create);
  if (created.problem !== undefined) {
    effects.err(
      `${steps.create.name} failed: ${created.problem}\n` +
        `Nothing was connected. Check whether ${full} exists on GitHub before you run this again.`,
    );
    return { status: created.status, created: false };
  }
  effects.out(`== ${steps.connect.name}`);
  const connected = await effects.runStep(steps.connect);
  if (connected.problem !== undefined) {
    effects.err(
      `${steps.connect.name} failed: ${connected.problem}\n` +
        `${full} was created, but origin is not set. ` +
        `Set it with: git -C ${shellWord(target.path)} remote add origin ${remoteUrl(owner, name)}`,
    );
    return { status: connected.status, created: true };
  }
  effects.out(`Created ${full} and set origin to ${remoteUrl(owner, name)}. Nothing was pushed.`);
  effects.out(`To push, once the starting files are filled in: ${pushCommand(target.path)}`);
  return { status: 0, created: true };
}

// Creates the GitHub repository of the project at args.path, which is relative
// to workingFolder. Returns the exit code: 1 when a check fails, which changes
// nothing.
export async function runRepoCreate(
  workingFolder: string,
  args: RepoCreateArgs,
  effects: RepoEffects,
): Promise<number> {
  const path = resolve(workingFolder, args.path);
  const owner = targetOwner(path);
  const name = targetName(path);
  const problems = await checkProblems(path, owner, name, effects);
  if (problems.length > 0) {
    for (const problem of problems) {
      effects.err(problem);
    }
    effects.err('repo create failed; nothing was changed');
    return 1;
  }
  const end = await createRepository(
    { path, visibility: args.visibility, description: args.description },
    effects,
  );
  return end.status;
}

async function checkProblems(
  path: string,
  owner: string,
  name: string,
  effects: RepoEffects,
): Promise<string[]> {
  if ((await effects.pathKind(path)) !== 'folder') {
    return [`${path} is not an existing folder`];
  }
  if ((await effects.pathKind(join(path, '.git'))) === 'missing') {
    return [`${path} is not a Git repository: it has no .git`];
  }
  const own = pathProblems(path);
  if (own.length > 0) {
    return own;
  }
  const remotes = await effects.runStepCaptured(listRemotesStep(path));
  if (remotes.problem !== undefined) {
    return [remotes.problem];
  }
  if (hasOrigin(remotes.stdout)) {
    return [`${name} has an origin remote already`];
  }
  return githubProblems(dirname(path), owner, name, effects);
}
