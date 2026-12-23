// Copied from mrzli/project-template by its sync. Edit it there.
import type { Step, StepEnd } from './steps';

// The variables local to a repository, such as GIT_DIR, which Git sets for its
// hooks and for the commands of rebase --exec. A Git command that inherits them
// acts on their repository, whatever folder it runs in.

export const LOCAL_GIT_VARIABLES_RESULT_KINDS = ['found', 'problem'] as const;
export type LocalGitVariablesResultKind = (typeof LOCAL_GIT_VARIABLES_RESULT_KINDS)[number];

export interface LocalGitVariablesResultBase {
  readonly kind: LocalGitVariablesResultKind;
}

export interface LocalGitVariablesResultFound extends LocalGitVariablesResultBase {
  readonly kind: 'found';
  readonly names: readonly string[];
}

export interface LocalGitVariablesResultProblem extends LocalGitVariablesResultBase {
  readonly kind: 'problem';
  readonly message: string;
}

// The names of the variables, or why Git did not give them.
export type LocalGitVariablesResult = LocalGitVariablesResultFound | LocalGitVariablesResultProblem;

// Asks Git, run in folder, for the names of the variables local to a
// repository, with git rev-parse --local-env-vars, which Git documents for
// this. runStepCaptured runs a program and returns its standard output.
export async function findLocalGitVariables(
  folder: string,
  runStepCaptured: (step: Step) => Promise<StepEnd>,
): Promise<LocalGitVariablesResult> {
  const listed = await runStepCaptured({
    name: 'git rev-parse',
    cwd: folder,
    argv: ['git', 'rev-parse', '--local-env-vars'],
  });
  if (listed.problem !== undefined) {
    return {
      kind: 'problem',
      message: `could not list Git's repository variables in ${folder}: ${listed.problem}`,
    };
  }
  return { kind: 'found', names: listed.stdout.split('\n').filter((name) => name !== '') };
}
