import { join, resolve } from 'node:path';

import type { ProgramEnd, Step } from './bootstrap';
import type { PathKind } from './effects';
import { INIT_LAYERS, TOOLING_PATHS, targetProblems, targetValues } from './init';
import { combineLayers } from './layers';
import { MARKER_PATH, markerText } from './marker';
import { planProjectFiles, writeProjectFiles } from './project-files';
import { checkoutFiles, readSetFiles } from './project-source';
import { readTemplate, type TemplateEffects } from './template';
import { changesProblem, readTemplateCommit, type TemplateCommitEffects } from './template-commit';

// bin/dev init <path> --description <text>: sets up the base and tooling
// layers in an existing Git repository. It copies the starting files that the
// target lacks, with the placeholders filled in, and keeps those it has; then
// the owned files and the layers' parts of the merged files, as a sync would.
// It records the template's newest commit and the layers in the marker file,
// then runs the target's own bin/dev verify, which installs the packages from
// the lockfile first. It commits nothing.

// What init uses of the outside world.
export interface InitEffects extends TemplateEffects, TemplateCommitEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // Writes a file, with the folders it needs.
  readonly writeText: (path: string, content: string) => Promise<void>;
  // Writes a file with its permission bits, with the folders it needs.
  readonly writeFile: (path: string, bytes: Uint8Array, mode: number) => Promise<void>;
  // Removes a file.
  readonly removeFile: (path: string) => Promise<void>;
  // What is at a path, following links.
  readonly pathKind: (path: string) => Promise<PathKind>;
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
}

// What init is asked to do.
export interface InitArgs {
  // The target, relative to the working folder.
  readonly path: string;
  // The project's one-sentence description, for {{description}}.
  readonly description: string;
}

// Sets up the target, which args.path names relative to workingFolder, from
// the template in repositoryFolder. Returns the exit code: 1 when it refuses
// or fails before verify, otherwise verify's. It writes nothing before all its
// checks have passed.
export async function runInit(
  repositoryFolder: string,
  workingFolder: string,
  args: InitArgs,
  effects: InitEffects,
): Promise<number> {
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    return refuse(effects, template.problems);
  }
  const target = resolve(workingFolder, args.path);
  const problems = targetProblems({
    path: target,
    kind: await effects.pathKind(target),
    hasGit: (await effects.pathKind(join(target, '.git'))) !== 'missing',
    existingToolingPaths: await existingToolingPaths(target, effects),
  });
  if (problems.length > 0) {
    return refuse(effects, problems);
  }

  const set = combineLayers(template.layers, INIT_LAYERS);
  const existing = await readSetFiles(checkoutFiles(target, effects), set, [
    ...set.starting.keys(),
  ]);
  const planned = planProjectFiles({
    set,
    values: targetValues(target, args.description),
    existing,
  });
  if (planned.kind === 'problems') {
    return refuse(effects, planned.problems);
  }
  const { plan } = planned;

  const templateCommit = await readTemplateCommit(repositoryFolder, 'init', effects);
  if (templateCommit.kind === 'problem') {
    return refuse(effects, [templateCommit.message]);
  }
  const { commit } = templateCommit;

  const written = [...plan.writes.map(({ path }) => path), ...plan.removals, MARKER_PATH];
  const targetStatus = await effects.runStepCaptured({
    name: 'git status of the target',
    cwd: target,
    argv: ['git', 'status', '--porcelain', '--untracked-files=all', '--', ...written],
  });
  if (targetStatus.problem !== undefined) {
    return refuse(effects, [targetStatus.problem]);
  }
  const targetChanges = changesProblem(
    targetStatus.stdout,
    `${target} has uncommitted changes in the paths init writes`,
  );
  if (targetChanges !== undefined) {
    return refuse(effects, [targetChanges]);
  }

  for (const path of plan.removals) {
    await effects.removeFile(join(target, path));
  }
  await writeProjectFiles(target, plan.writes, effects.writeFile);
  await effects.writeText(join(target, MARKER_PATH), markerText({ commit, layers: INIT_LAYERS }));
  effects.out(
    `Wrote ${String(plan.writes.length + 1)} files of the layers ${INIT_LAYERS.join(', ')} at ${commit} to ${target}.`,
  );
  for (const path of plan.kept) {
    effects.out(`  kept the project's own ${path}`);
  }

  const verify: Step = {
    name: "the target's bin/dev verify",
    cwd: target,
    argv: [join(target, 'bin/dev'), 'verify'],
  };
  effects.out(`== ${verify.name}, which installs the packages first`);
  const end = await effects.runStep(verify);
  if (end.problem !== undefined) {
    effects.err(`${verify.name} failed: ${end.problem}`);
  }
  return end.status;
}

function refuse(effects: InitEffects, problems: readonly string[]): number {
  for (const problem of problems) {
    effects.err(problem);
  }
  effects.err('init failed; nothing was written');
  return 1;
}

async function existingToolingPaths(target: string, effects: InitEffects): Promise<string[]> {
  const existing: string[] = [];
  for (const path of TOOLING_PATHS) {
    if ((await effects.pathKind(join(target, path))) !== 'missing') {
      existing.push(path);
    }
  }
  return existing;
}
