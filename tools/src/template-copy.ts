import { join } from 'node:path';

import type { ProgramEnd, Step, WorkspaceInstallEffects } from './bootstrap';
import { combineLayers, type Layers } from './layers';
import { type Placeholders, planProjectFiles, writeProjectFiles } from './project-files';
import { changesRootPackages, installNewRootPackages } from './root-packages';

// The checks that the template works as a project: each copies layers into a
// new project under .scratch/temp/ and runs that project's own bin/dev verify.
// bin/dev verify copies the layers of a project with tooling, and bin/dev
// verify-layers copies every layer. The copy sits in the folder layout of a
// real project, ~/projects/personal/<owner>/<repository> beside mrzli-jslib,
// with mrzli-jslib a link to the real owner folder, and is a Git repository of
// its own.

// The layers of verify's copy: those of a project that has the template's
// tooling.
const toolingCopyLayers: readonly string[] = ['base', 'tooling'];

// The folders of the two checks' copies, each with its owner folder and the
// link, relative to this repository. They differ, so that the checks can run
// at the same time.
const toolingCopyFolder = '.scratch/temp/template-check';
const everyLayerCopyFolder = '.scratch/temp/layers-check';

// What the copy's placeholders stand for: its repository name, its owner's
// folder name, and a description.
const copyValues: Placeholders = {
  name: 'project',
  owner: 'owner',
  description: "The template's check project.",
};

// What the checks take from the process.
export interface TemplateCopyPlaces {
  // The checkout of this repository that runs, the main one or a worktree.
  readonly repositoryFolder: string;
  // The folder that holds the libraries.
  readonly ownerFolder: string;
  // The path of the Bun that runs bin/dev.
  readonly bun: string;
}

// What the checks use of the outside world.
export interface TemplateCopyEffects extends WorkspaceInstallEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
  // Writes a file with its permission bits, with the folders it needs.
  readonly writeFile: (path: string, bytes: Uint8Array, mode: number) => Promise<void>;
  // Removes a folder with its contents, if it is there.
  readonly removeFolder: (path: string) => Promise<void>;
  // Makes the path a symbolic link to the target, with the folders it needs.
  readonly makeLink: (path: string, target: string) => Promise<void>;
}

// Runs the verify of a project of the base and tooling layers, and keeps the
// project until the next check. Returns the exit code: the status of the step
// that failed, or 0.
export function checkTemplateCopy(
  places: TemplateCopyPlaces,
  layers: Layers,
  effects: TemplateCopyEffects,
): Promise<number> {
  const base = join(places.repositoryFolder, toolingCopyFolder);
  return verifyCopy(base, places, layers, toolingCopyLayers, effects);
}

// Runs the verify of a project of every layer, then removes the project, whose
// languages' build output is large. Returns the exit code: the status of the
// step that failed, or 0.
export async function checkEveryLayer(
  places: TemplateCopyPlaces,
  layers: Layers,
  effects: TemplateCopyEffects,
): Promise<number> {
  const base = join(places.repositoryFolder, everyLayerCopyFolder);
  try {
    return await verifyCopy(base, places, layers, [...layers.keys()], effects);
  } finally {
    await effects.removeFolder(base);
  }
}

// Makes a project of the layers in names below the folder base, in place of an
// earlier one, and runs its verify. Returns the exit code.
async function verifyCopy(
  base: string,
  places: TemplateCopyPlaces,
  layers: Layers,
  names: readonly string[],
  effects: TemplateCopyEffects,
): Promise<number> {
  const project = join(base, copyValues.owner, copyValues.name);
  const planned = planProjectFiles({
    set: combineLayers(layers, names),
    values: copyValues,
    existing: new Map(),
  });
  if (planned.kind === 'problems') {
    for (const problem of planned.problems) {
      effects.err(problem);
    }
    return 1;
  }
  await effects.removeFolder(base);
  await effects.makeLink(join(base, 'mrzli-jslib'), places.ownerFolder);
  await writeProjectFiles(project, planned.plan.writes, effects.writeFile);
  effects.out(`The template, copied to ${project}:`);
  const init = await runShown(
    { name: 'git init', cwd: project, argv: ['git', 'init', '--quiet'] },
    effects,
  );
  if (init !== 0) {
    return init;
  }
  if (changesRootPackages(planned.plan.writes.map(({ path }) => path))) {
    const problem = await installNewRootPackages(project, places.bun, effects);
    if (problem !== undefined) {
      effects.err(problem);
      return 1;
    }
  }
  return runShown(
    { name: "the template's verify", cwd: project, argv: [join(project, 'bin/dev'), 'verify'] },
    effects,
  );
}

// Runs the step, and reports it when it fails. Returns its exit code.
async function runShown(step: Step, effects: TemplateCopyEffects): Promise<number> {
  const end = await effects.runStep(step);
  if (end.problem !== undefined) {
    effects.err(`${step.name} failed: ${end.problem}`);
  }
  return end.status;
}
