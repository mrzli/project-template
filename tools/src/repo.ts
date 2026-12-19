import type { Step } from './bootstrap';
import { shellWord } from './shell';

// The policy of bin/dev repo create, and of the last stage of create: the
// programs that check GitHub, create the repository and connect the project
// to it, and what their answers mean. Pure: run-repo-create.ts runs them.

export const VISIBILITIES = ['private', 'public'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

// The most repositories that the listing of an owner asks for. A listing that
// is full may be missing some, so it cannot show that a name is free.
export const LIST_LIMIT = 1000;

// The name of the remote that connects a project to its GitHub repository.
export const REMOTE_NAME = 'origin';

// The repository's full name, such as mrzli/project-template.
export function repositoryName(owner: string, name: string): string {
  return `${owner}/${name}`;
}

// The SSH address of the repository, in the form that arc projects sync
// gives a project's origin.
export function remoteUrl(owner: string, name: string): string {
  return `git@github.com:${repositoryName(owner, name)}.git`;
}

// The program that shows whether the GitHub CLI is logged in.
export function loginStep(cwd: string): Step {
  return { name: 'check the GitHub login', cwd, argv: ['gh', 'auth', 'status'] };
}

// The program that lists the project's remotes, one name per line.
export function listRemotesStep(projectFolder: string): Step {
  return { name: 'list remotes', cwd: projectFolder, argv: ['git', 'remote'] };
}

// Whether the output of git remote lists the origin remote.
export function hasOrigin(remotes: string): boolean {
  return remotes.split('\n').some((line) => line.trim() === REMOTE_NAME);
}

// The program that lists the names of an owner's repositories as JSON.
export function listRepositoriesStep(cwd: string, owner: string): Step {
  return {
    name: 'list repositories',
    cwd,
    argv: ['gh', 'repo', 'list', owner, '--json', 'name', '--limit', String(LIST_LIMIT)],
  };
}

export const REPOSITORY_NAMES_KINDS = ['names', 'problem'] as const;
export type RepositoryNamesKind = (typeof REPOSITORY_NAMES_KINDS)[number];

export interface RepositoryNamesBase {
  readonly kind: RepositoryNamesKind;
}

export interface RepositoryNamesNames extends RepositoryNamesBase {
  readonly kind: 'names';
  readonly names: readonly string[];
}

export interface RepositoryNamesProblem extends RepositoryNamesBase {
  readonly kind: 'problem';
  readonly message: string;
}

// The repository names that a listing shows, or why it cannot show them all.
export type RepositoryNames = RepositoryNamesNames | RepositoryNamesProblem;

// The repository names in the output of gh repo list --json name.
export function repositoryNames(output: string, owner: string): RepositoryNames {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    return { kind: 'problem', message: 'The list of repositories is not valid JSON.' };
  }
  if (!Array.isArray(parsed)) {
    return { kind: 'problem', message: 'The list of repositories is not a list.' };
  }
  const names: string[] = [];
  for (const entry of parsed as unknown[]) {
    const name =
      typeof entry === 'object' && entry !== null && 'name' in entry ? entry.name : undefined;
    if (typeof name !== 'string') {
      return { kind: 'problem', message: 'The list of repositories has an entry without a name.' };
    }
    names.push(name);
  }
  return names.length >= LIST_LIMIT
    ? { kind: 'problem', message: `${owner} has ${String(LIST_LIMIT)} or more repositories.` }
    : { kind: 'names', names };
}

// Whether the listing has a repository of the name. GitHub ignores the case of
// names.
export function repositoryExists(name: string, names: readonly string[]): boolean {
  return names.some((existing) => existing.toLowerCase() === name.toLowerCase());
}

// The programs that make the repository and connect the project to it.
export interface RepoCreateSteps {
  readonly create: Step;
  readonly connect: Step;
}

// The programs that make the repository and connect the project to it, to run
// in that order: create a repository of the visibility with the description,
// without cloning or pushing, and set the project's origin remote. Nothing is
// pushed.
export function repoCreateSteps(
  projectFolder: string,
  owner: string,
  name: string,
  visibility: Visibility,
  description: string,
): RepoCreateSteps {
  return {
    create: {
      name: 'create GitHub repository',
      cwd: projectFolder,
      argv: [
        'gh',
        'repo',
        'create',
        repositoryName(owner, name),
        `--${visibility}`,
        `--description=${description}`,
      ],
    },
    connect: {
      name: 'set origin remote',
      cwd: projectFolder,
      argv: ['git', 'remote', 'add', REMOTE_NAME, remoteUrl(owner, name)],
    },
  };
}

// How to push the project once its starting files are filled in, from any
// folder.
export function pushCommand(projectFolder: string): string {
  return `git -C ${shellWord(projectFolder)} push -u ${REMOTE_NAME} master`;
}
