import { join } from 'node:path';

import type { ProgramEnd, Step } from './bootstrap';
import { CHECKS_FILE, readChecks } from './checks';

// The policy of bin/dev verify: the programs it runs, in order. The policy is
// pure, and verifyProject and runSteps run steps through the effects they are
// given: effects.ts has the real ones.

// The export condition through which the tools read the linked libraries'
// TypeScript source, which bun test needs as bin/dev does.
const sourceCondition = '@mrzli-jslib/source';

// The time limit of each of the tools' tests, in milliseconds. Some start
// programs, which can take longer than Bun's default of 5 seconds while other
// checks run beside them. The test script in package.json has the same limit.
const testTimeLimit = 60_000;

// The lint settings that Oxlint accepts only on the command line or in the
// `options` of a root configuration. They are flags because the tools'
// .oxlintrc.json is a nested configuration, in which Oxlint refuses `options`,
// for an editor that runs Oxlint from the project's root.
const lintFlags = [
  '--deny-warnings',
  '--type-aware',
  '--report-unused-disable-directives-severity=error',
];

// What running steps uses of the outside world.
export interface StepEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
}

// What verify uses of the outside world.
export interface ProjectVerifyEffects extends StepEffects {
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
}

// Runs bin/dev verify on the project in projectFolder: reads the layers'
// checks from tools/checks.json, then runs the steps. Returns the exit code:
// 0 when all succeeded, 1 when the checks cannot be read, or the failed
// step's status.
export async function verifyProject(
  projectFolder: string,
  bun: string,
  effects: ProjectVerifyEffects,
): Promise<number> {
  const checks = readChecks(
    await effects.readText(join(projectFolder, CHECKS_FILE)),
    projectFolder,
  );
  if (checks.kind === 'problems') {
    checks.problems.forEach(effects.err);
    return 1;
  }
  return runSteps(verifySteps(projectFolder, bun, checks.steps), effects);
}

// Runs the steps in order, and stops at the first that fails. Returns the exit
// code: 0 when all succeeded, or the failed step's status. A name is shown
// before each step when more than one runs.
export async function runSteps(steps: readonly Step[], effects: StepEffects): Promise<number> {
  for (const step of steps) {
    if (steps.length > 1) {
      effects.out(`== ${step.name}`);
    }
    const end = await effects.runStep(step);
    if (end.problem !== undefined) {
      effects.err(`${step.name} failed: ${end.problem}`);
      return end.status;
    }
  }
  return 0;
}

// The steps of bin/dev verify, in order: the tooling's own checks, then the
// layers' checks from tools/checks.json. The project's own checks go after
// them. The tooling's checks are the whitespace checks of Git on the worktree
// and the index, the format check, lint, the type check and the tests, which
// run with bun, the path of the Bun that runs bin/dev.
export function verifySteps(
  projectFolder: string,
  bun: string,
  layerChecks: readonly Step[],
): Step[] {
  const tools = join(projectFolder, 'tools');
  return [
    { name: 'git diff --check', cwd: projectFolder, argv: ['git', 'diff', '--check'] },
    {
      name: 'git diff --cached --check',
      cwd: projectFolder,
      argv: ['git', 'diff', '--cached', '--check'],
    },
    { name: 'format check', cwd: tools, argv: [packageProgram(tools, 'oxfmt'), '--check'] },
    { name: 'lint', cwd: tools, argv: [packageProgram(tools, 'oxlint'), ...lintFlags] },
    { name: 'type check', cwd: tools, argv: [packageProgram(tools, 'tsc'), '--noEmit'] },
    {
      name: 'tests',
      cwd: tools,
      argv: [bun, 'test', `--conditions=${sourceCondition}`, `--timeout=${testTimeLimit}`],
    },
    ...layerChecks,
  ];
}

// A program installed in the tools' packages.
function packageProgram(toolsFolder: string, name: string): string {
  return join(toolsFolder, 'node_modules/.bin', name);
}
