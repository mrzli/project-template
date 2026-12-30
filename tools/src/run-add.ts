import { join, resolve } from 'node:path';

import type { LinkEffects, ProgramEnd, Step } from './bootstrap';
import { cargoNameProblems } from './cargo-name';
import type { PathKind } from './effects';
import { decodeUtf8 } from './files';
import { combineLayers, hasToolingLayer } from './layers';
import { MARKER_PATH, markerLayers, markerState, markerText, OLD_MARKER_PATH } from './marker';
import type { CommandPlaces } from './places';
import { planProjectFiles, takesName, writeProjectFiles } from './project-files';
import { checkoutFiles, readSetFiles } from './project-source';
import {
  layerListProblems,
  nameProblems,
  ownerProblems,
  targetName,
  targetValues,
} from './project-target';
import {
  catalogProblem,
  changesRootPackages,
  installNewRootPackages,
  ROOT_LOCKFILE,
} from './root-packages';
import { cargoManifest, leftOutStartingFiles } from './starting-packages';
import { readTemplate, type TemplateEffects } from './template';
import { changesProblem, readTemplateCommit, type TemplateCommitEffects } from './template-commit';

// bin/dev add <path> <layers>: adds layers of the template to an existing Git
// repository, which may be a project of the template already. It writes the
// owned files and the layers' parts of the merged files of all the project's
// layers, as a sync would, copies the starting files of the layers added that
// the project lacks and keeps the ones it has, without the package that a layer
// starts in its workspace when the project has the workspace's root manifest,
// and without the app that a layer starts when the project has one of its own,
// and records the template's newest commit and the layers in the marker file. It runs bun
// install at the root when it writes a package.json outside tools/, then the
// project's own bin/dev verify when the project has the tooling layer, and
// commits nothing.

// What add uses of the outside world.
export interface AddEffects extends TemplateEffects, TemplateCommitEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
  // Writes a file, with the folders it needs.
  readonly writeText: (path: string, content: string) => Promise<void>;
  // Writes a file with its permission bits, with the folders it needs.
  readonly writeFile: (path: string, bytes: Uint8Array, mode: number) => Promise<void>;
  // Removes a file.
  readonly removeFile: (path: string) => Promise<void>;
  // What linking the libraries uses.
  readonly link: LinkEffects;
  // What is at a path, following links.
  readonly pathKind: (path: string) => Promise<PathKind>;
  // Runs a step with its output on the terminal.
  readonly runStep: (step: Step) => Promise<ProgramEnd>;
}

// What add is asked to do.
export interface AddArgs {
  // The project, relative to the working folder.
  readonly path: string;
  // The layers to add, by path.
  readonly layers: readonly string[];
}

// The text that {{description}} stands for in the starting files that add
// copies, since add is given no description: a fill mark, which the
// create-project skill replaces.
export const ADD_DESCRIPTION = "<!-- fill: the project's description -->";

// Adds the layers to the project at args.path, relative to the working folder,
// from the template in this repository. Returns the exit code: 1 when it
// refuses or fails before verify, otherwise verify's. It writes nothing before all its
// checks have passed.
export async function runAdd(
  places: CommandPlaces,
  args: AddArgs,
  effects: AddEffects,
): Promise<number> {
  const { repositoryFolder, workingFolder, bun } = places;
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    return refuse(effects, template.problems);
  }
  const { layers } = template;
  const target = resolve(workingFolder, args.path);
  const state = markerState(
    await effects.readText(join(target, MARKER_PATH)),
    await effects.readText(join(target, OLD_MARKER_PATH)),
  );
  if (state.kind === 'invalid') {
    return refuse(effects, [`${join(target, MARKER_PATH)} is not a valid marker file`]);
  }
  const had = state.kind === 'missing' ? [] : markerLayers(state);
  const all = [...had, ...args.layers];
  const problems = [
    ...(await targetProblems(target, effects)),
    ...had
      .filter((name) => !layers.has(name))
      .map((name) => `The project's layer ${name} is no layer of the template`),
    ...args.layers
      .filter((name) => had.includes(name))
      .map((name) => `${target} has the layer ${name} already`),
    ...layerListProblems(layers, args.layers, all, "the project's layers and the list"),
  ];
  if (problems.length > 0) {
    return refuse(effects, problems);
  }

  const combined = combineLayers(layers, all);
  const added = combineLayers(layers, args.layers).starting;
  const existing = await readSetFiles(checkoutFiles(target, effects), combined, [...added.keys()]);
  const ownApps = await appManifests(target, effects);
  if (ownApps.problem !== undefined) {
    return refuse(effects, [ownApps.problem]);
  }
  const leftOut = leftOutStartingFiles(layers, added, existing, ownApps.paths);
  const leftOutPaths = leftOut.map(({ path }) => path);
  const starting = new Map([...added].filter(([path]) => !leftOutPaths.includes(path)));
  const folderNameProblems = [
    ...nameProblems(targetName(target), takesName(starting, existing, 'package.json')),
    ...(takesName(starting, existing, cargoManifest) ? cargoNameProblems(targetName(target)) : []),
  ];
  const planned = planProjectFiles({
    set: { ...combined, starting },
    values: targetValues(target, ADD_DESCRIPTION),
    existing,
  });
  if (planned.kind === 'problems' || folderNameProblems.length > 0) {
    return refuse(effects, [
      ...folderNameProblems,
      ...(planned.kind === 'problems' ? planned.problems : []),
    ]);
  }
  const { plan } = planned;
  const rootPackage = plan.writes.find(({ path }) => path === 'package.json');
  const catalog =
    rootPackage === undefined ? undefined : catalogProblem(decodeUtf8(rootPackage.bytes) ?? '');
  if (catalog !== undefined) {
    return refuse(effects, [`${join(target, 'package.json')} ${catalog}`]);
  }

  const templateCommit = await readTemplateCommit(repositoryFolder, 'add', effects);
  if (templateCommit.kind === 'problem') {
    return refuse(effects, [templateCommit.message]);
  }
  const { commit } = templateCommit;

  const removals = [...plan.removals, ...(state.kind === 'old' ? [OLD_MARKER_PATH] : [])];
  const writes = plan.writes.map(({ path }) => path);
  const installs = changesRootPackages([...writes, ...removals]);
  const written = [...writes, ...removals, MARKER_PATH, ...(installs ? [ROOT_LOCKFILE] : [])];
  const status = await effects.runStepCaptured({
    name: 'git status of the project',
    cwd: target,
    argv: ['git', 'status', '--porcelain', '--untracked-files=all', '--', ...written],
  });
  if (status.problem !== undefined) {
    return refuse(effects, [status.problem]);
  }
  const changes = changesProblem(
    status.stdout,
    `${target} has uncommitted changes in the paths add writes`,
  );
  if (changes !== undefined) {
    return refuse(effects, [changes]);
  }

  for (const path of removals) {
    await effects.removeFile(join(target, path));
  }
  await writeProjectFiles(target, plan.writes, effects.writeFile);
  await effects.writeText(join(target, MARKER_PATH), markerText({ commit, layers: all }));
  effects.out(
    `Added the layers ${args.layers.join(', ')} at ${commit}: wrote ${String(plan.writes.length + 1)} files to ${target}.`,
  );
  for (const path of plan.kept) {
    effects.out(`  kept the project's own ${path}`);
  }
  for (const { path, manifest } of leftOut) {
    effects.out(`  left out ${path}, since the project has its own ${manifest}`);
  }

  if (installs) {
    effects.out('== bun install at the root');
    const problem = await installNewRootPackages(target, bun, effects);
    if (problem !== undefined) {
      effects.err(problem);
      effects.err(
        `The files that add wrote stay in ${target}, uncommitted. Undo them there, fix the cause, and run add again.`,
      );
      return 1;
    }
  }
  if (!hasToolingLayer(all)) {
    return 0;
  }
  const verify: Step = {
    name: "the project's bin/dev verify",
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

// The problems with the project's folder: it is no existing Git repository,
// or its owner does not fit.
async function targetProblems(target: string, effects: AddEffects): Promise<string[]> {
  if ((await effects.pathKind(target)) !== 'folder') {
    return [`${target} is not an existing folder`];
  }
  return [
    ...ownerProblems(target),
    ...((await effects.pathKind(join(target, '.git'))) === 'missing'
      ? [`${target} is not a Git repository: it has no .git`]
      : []),
  ];
}

// The package.json files below the folders of the project's apps/, relative to
// the project and sorted, among the files that Git tracks or would track, or the
// problem.
async function appManifests(
  target: string,
  effects: AddEffects,
): Promise<{ readonly problem: string | undefined; readonly paths: readonly string[] }> {
  const { problem, stdout } = await effects.runStepCaptured({
    name: "git ls-files of the project's apps",
    cwd: target,
    argv: [
      'git',
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      ':(glob)apps/*/**/package.json',
    ],
  });
  const paths: string[] = [];
  // Git lists a file with a merge conflict more than once.
  for (const path of new Set(stdout.split('\0').filter((listed) => listed !== ''))) {
    // Git also lists a tracked file that the checkout has deleted.
    if ((await effects.readText(join(target, path))) !== undefined) {
      paths.push(path);
    }
  }
  return { problem, paths: paths.toSorted() };
}

function refuse(effects: AddEffects, problems: readonly string[]): number {
  for (const problem of problems) {
    effects.err(problem);
  }
  effects.err('add failed; nothing was written');
  return 1;
}
