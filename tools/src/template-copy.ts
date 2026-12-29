import { join } from 'node:path';

import type { ProgramEnd, Step, WorkspaceInstallEffects } from './bootstrap';
import {
  combineLayers,
  hasToolingLayer,
  type Layers,
  requiredLayers,
  sameStartPairs,
} from './layers';
import { type Placeholders, planProjectFiles, writeProjectFiles } from './project-files';
import { changesRootPackages, installNewRootPackages } from './root-packages';

// The checks that the template works as a project: each copies layers into a
// new project under .scratch/temp/ and runs that project's own bin/dev verify.
// bin/dev verify copies the layers of a project with tooling, and bin/dev
// verify-layers copies every layer, into as many projects as that takes, one
// after the other. A copy sits in the folder layout of a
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

// Runs the verify of the projects of everyLayerProjects, one after the other,
// and removes the last one, whose languages' build output is large. The first
// failure ends the check. Returns the exit code: the status of the step that
// failed, or 0.
export async function checkEveryLayer(
  places: TemplateCopyPlaces,
  layers: Layers,
  effects: TemplateCopyEffects,
): Promise<number> {
  const base = join(places.repositoryFolder, everyLayerCopyFolder);
  try {
    for (const names of everyLayerProjects(layers)) {
      effects.out(`== the layers ${names.join(', ')}`);
      const status = await verifyCopy(base, places, layers, names, effects);
      if (status !== 0) {
        return status;
      }
    }
    return 0;
  } finally {
    await effects.removeFolder(base);
  }
}

// The layers of each project that the check of every layer makes, so that each
// layer is in one, without two layers of which a project takes only one. The
// first project takes each layer in turn, with what it requires, that fits with
// those taken. Each layer left out gets a further project, of only it and what
// it requires. Each project lists its layers in the order of layers.
export function everyLayerProjects(layers: Layers): string[][] {
  const names = [...layers.keys()];
  function inOrder(taken: ReadonlySet<string>): string[] {
    return names.filter((name) => taken.has(name));
  }
  const first = names.reduce<ReadonlySet<string>>((taken, name) => {
    const wider = new Set([...taken, ...requiredLayers(layers, [name])]);
    return sameStartPairs(layers, [...wider]).length === 0 ? wider : taken;
  }, new Set());
  return [
    inOrder(first),
    ...names
      .filter((name) => !first.has(name))
      .map((name) => inOrder(requiredLayers(layers, [name]))),
  ];
}

// Makes a project of the layers in names below the folder base, in place of an
// earlier one, and runs its verify when it has the tooling layer. Returns the
// exit code.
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
  if (!hasToolingLayer(names)) {
    effects.out('No bin/dev verify to run: the project lacks the layer tooling.');
    return 0;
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
