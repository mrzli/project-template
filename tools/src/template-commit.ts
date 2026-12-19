import type { Step } from './bootstrap';
import { LAYERS_FOLDER } from './layers';

// The commit of this repository that a project records in its marker file, and
// the checks that make the commit describe what create, add and sync copy. Pure,
// apart from readTemplateCommit, which runs the Git steps it is given.

// The commit that a Git step printed, or undefined when it is not a full
// commit hash.
export function parseCommit(stdout: string): string | undefined {
  const commit = stdout.trim();
  return /^[0-9a-f]{40}$/.test(commit) ? commit : undefined;
}

// The problem with the changes that Git reports, given `git status
// --porcelain` output, or undefined when there are none. what says where the
// changes are, such as "The target has uncommitted changes in the paths add
// writes".
export function changesProblem(porcelain: string, what: string): string | undefined {
  const lines = porcelain.split('\n').filter((line) => line.trim() !== '');
  return lines.length === 0
    ? undefined
    : `${what}:\n${lines.map((line) => `  ${line}`).join('\n')}`;
}

// What readTemplateCommit uses of the outside world.
export interface TemplateCommitEffects {
  // Runs a step and returns its standard output, with its problem when it
  // failed.
  readonly runStepCaptured: (step: Step) => Promise<{
    readonly problem: string | undefined;
    readonly stdout: string;
  }>;
}

export const TEMPLATE_COMMIT_KINDS = ['commit', 'problem'] as const;
export type TemplateCommitKind = (typeof TEMPLATE_COMMIT_KINDS)[number];

export interface TemplateCommitBase {
  readonly kind: TemplateCommitKind;
}

export interface TemplateCommitCommit extends TemplateCommitBase {
  readonly kind: 'commit';
  readonly commit: string;
}

export interface TemplateCommitProblem extends TemplateCommitBase {
  readonly kind: 'problem';
  readonly message: string;
}

// The commit to record, or why there is none.
export type TemplateCommit = TemplateCommitCommit | TemplateCommitProblem;

// The newest commit of this repository that changed the layers, after
// checking that the layers have no uncommitted or ignored files, so that the
// commit's layers equal the ones that are copied. A commit that changes
// nothing under the layers, such as a sync of this repository, does not
// move it. copier names what copies the template, such as "create".
export async function readTemplateCommit(
  repositoryFolder: string,
  copier: string,
  effects: TemplateCommitEffects,
): Promise<TemplateCommit> {
  const status = await effects.runStepCaptured({
    name: 'git status of the layers',
    cwd: repositoryFolder,
    argv: [
      'git',
      'status',
      '--porcelain',
      '--untracked-files=all',
      '--ignored',
      '--',
      LAYERS_FOLDER,
    ],
  });
  if (status.problem !== undefined) {
    return { kind: 'problem', message: status.problem };
  }
  const changes = changesProblem(
    status.stdout,
    `This repository has uncommitted or ignored files under ${LAYERS_FOLDER}/, so its commit would not describe what ${copier} copies`,
  );
  if (changes !== undefined) {
    return { kind: 'problem', message: changes };
  }
  return readNewestTemplateCommit(repositoryFolder, effects);
}

// The newest commit of this repository that changed the layers, whatever
// the layers' uncommitted files.
export async function readNewestTemplateCommit(
  repositoryFolder: string,
  effects: TemplateCommitEffects,
): Promise<TemplateCommit> {
  const log = await effects.runStepCaptured({
    name: 'git log of the layers',
    cwd: repositoryFolder,
    argv: ['git', 'log', '-1', '--format=%H', '--', `${LAYERS_FOLDER}/`],
  });
  const commit = log.problem === undefined ? parseCommit(log.stdout) : undefined;
  return commit === undefined
    ? {
        kind: 'problem',
        message: log.problem ?? `No commit of this repository changed ${LAYERS_FOLDER}/`,
      }
    : { kind: 'commit', commit };
}
