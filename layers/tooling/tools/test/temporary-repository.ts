// Copied from mrzli/project-template by its sync. Edit it there.
// Git repositories for tests, in temporary folders that the tests make and
// remove. A test that needs one makes it here, not with git init of its own.
import {
  type Environment,
  findLocalGitVariables,
  runCaptured,
  runStepCaptured,
  withoutVariables,
} from '../src/bootstrap';

// Makes folder a new Git repository on branch. Git runs in environment without
// the variables local to a repository, so that one that the test process
// inherited, such as GIT_DIR, cannot make Git act on another repository. Throws
// when Git fails.
export async function initRepository(
  folder: string,
  branch: string,
  environment: Environment,
): Promise<void> {
  const local = await findLocalGitVariables(folder, (step) => runStepCaptured(step, environment));
  if (local.kind === 'problem') {
    throw new Error(local.message);
  }
  const end = await runCaptured(
    { name: 'git init', cwd: folder, argv: ['git', 'init', '--quiet', '-b', branch] },
    withoutVariables(environment, local.names),
  );
  if (end.problem !== undefined) {
    const errors = end.kind === 'ended' ? `\n${end.errors}` : '';
    throw new Error(`git init failed in ${folder}: ${end.problem}${errors}`);
  }
}
