import { dirname, join, resolve } from 'node:path';

import type { LinkEffects, Step } from './bootstrap';
import { cargoNameProblems } from './cargo-name';
import type { ProjectFile } from './files';
import { combineLayers, hasToolingLayer, RUST_LAYER } from './layers';
import { MARKER_PATH, markerText } from './marker';
import type { CommandPlaces } from './places';
import { planProjectFiles, writeProjectFiles } from './project-files';
import {
  layerListProblems,
  pathProblems,
  targetName,
  targetOwner,
  targetValues,
} from './project-target';
import type { Visibility } from './repo';
import { changesRootPackages, installNewRootPackages } from './root-packages';
import { createRepository, githubProblems, type RepoEffects } from './run-repo-create';
import { shellWord } from './shell';
import { readTemplate, type TemplateEffects } from './template';
import { readTemplateCommit, type TemplateCommitEffects } from './template-commit';

// bin/dev create <path> --layers <layers> --description <text>
// [--repo private|public]: makes a new project from the template's layers, in
// three stages. First the checks that write nothing; a failure changes
// nothing. Then the local project: the layers' files with the placeholders
// filled in, the marker, git init, bun install at the root when it has a
// package.json there, the project's own bin/dev verify when it has the tooling
// layer, and the first commit; a failure removes the
// unfinished folder, so the same command can run again. Last, with --repo, the
// GitHub repository as repo create makes it; a failure keeps the local
// project. It pushes nothing.

// What create uses of the outside world.
export interface CreateEffects extends TemplateEffects, TemplateCommitEffects, RepoEffects {
  // Writes a file, with the folders it needs.
  readonly writeText: (path: string, content: string) => Promise<void>;
  // Writes a file with its permission bits, with the folders it needs.
  readonly writeFile: (path: string, bytes: Uint8Array, mode: number) => Promise<void>;
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
  // What linking the libraries uses.
  readonly link: LinkEffects;
  // Removes a folder with its contents, if it is there.
  readonly removeFolder: (path: string) => Promise<void>;
}

// What create is asked to do.
export interface CreateArgs {
  // The project, relative to the working folder.
  readonly path: string;
  // Every layer of the project, by path.
  readonly layers: readonly string[];
  // The project's one-sentence description, for {{description}} and GitHub.
  readonly description: string;
  // The visibility of the GitHub repository to create, or undefined for none.
  readonly visibility: Visibility | undefined;
}

// The message of the project's first commit.
export const FIRST_COMMIT_MESSAGE = 'Create the project from the project template';

// Creates the project at args.path, relative to the working folder, from the
// template in this repository. Returns the exit code.
export async function runCreate(
  places: CommandPlaces,
  args: CreateArgs,
  effects: CreateEffects,
): Promise<number> {
  const target = resolve(places.workingFolder, args.path);
  const checked = await checkBeforeWriting(places.repositoryFolder, target, args, effects);
  if (checked.kind === 'problems') {
    for (const problem of checked.problems) {
      effects.err(problem);
    }
    effects.err('create failed; nothing was written');
    return 1;
  }
  const code = await makeLocalProject(target, args, checked, places.bun, effects);
  if (code !== 0) {
    await effects.removeFolder(target);
    effects.err(`create failed; removed the unfinished ${target}, so you can run it again`);
    return code;
  }
  if (args.visibility === undefined) {
    return 0;
  }
  const created = await createRepository(
    { path: target, visibility: args.visibility, description: args.description },
    effects,
  );
  if (created.status !== 0 && !created.created) {
    effects.err(
      `The local project ${target} is kept. Run bin/dev repo create ${shellWord(args.path)} --visibility ${args.visibility} --description ${shellWord(args.description)} to create the GitHub repository.`,
    );
  }
  return created.status;
}

// What the checks found that the local project needs.
interface Checked {
  readonly kind: 'checked';
  readonly files: readonly ProjectFile[];
  readonly commit: string;
}

interface CheckProblems {
  readonly kind: 'problems';
  readonly problems: readonly string[];
}

// Stage 1: everything that can refuse, without writing. Collects the problems
// that are independent of each other.
async function checkBeforeWriting(
  repositoryFolder: string,
  target: string,
  args: CreateArgs,
  effects: CreateEffects,
): Promise<Checked | CheckProblems> {
  const owner = targetOwner(target);
  const ownerFolder = dirname(target);
  const ownerKind = await effects.pathKind(ownerFolder);
  const problems = [
    ...pathProblems(target),
    ...(args.layers.includes(RUST_LAYER) ? cargoNameProblems(targetName(target)) : []),
    ...((await effects.pathKind(target)) === 'missing' ? [] : [`${target} exists already`]),
    ...(ownerKind === 'folder' || owner === ''
      ? []
      : [`The owner folder ${ownerFolder} is not an existing folder`]),
  ];
  if (args.visibility !== undefined && ownerKind === 'folder') {
    problems.push(...(await githubProblems(ownerFolder, owner, targetName(target), effects)));
  }
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    return { kind: 'problems', problems: [...problems, ...template.problems] };
  }
  const layerProblems = layerListProblems(template.layers, args.layers, args.layers, '--layers');
  if (layerProblems.length > 0) {
    return { kind: 'problems', problems: [...problems, ...layerProblems] };
  }
  const planned = planProjectFiles({
    set: combineLayers(template.layers, args.layers),
    values: targetValues(target, args.description),
    existing: new Map(),
  });
  const templateCommit = await readTemplateCommit(repositoryFolder, 'create', effects);
  const found = [
    ...problems,
    ...(planned.kind === 'problems' ? planned.problems : []),
    ...(templateCommit.kind === 'problem' ? [templateCommit.message] : []),
  ];
  if (planned.kind === 'problems' || templateCommit.kind === 'problem' || found.length > 0) {
    return { kind: 'problems', problems: found };
  }
  return { kind: 'checked', files: planned.plan.writes, commit: templateCommit.commit };
}

// Stage 2: writes the project and makes its first commit. Returns the exit
// code, 0 when the project is complete. A thrown error counts as a failure.
async function makeLocalProject(
  target: string,
  args: CreateArgs,
  checked: Checked,
  bun: string,
  effects: CreateEffects,
): Promise<number> {
  try {
    await writeProjectFiles(target, checked.files, effects.writeFile);
    await effects.writeText(
      join(target, MARKER_PATH),
      markerText({ commit: checked.commit, layers: args.layers }),
    );
    effects.out(
      `Wrote ${String(checked.files.length + 1)} files of the layers ${args.layers.join(', ')} at ${checked.commit} to ${target}.`,
    );
    const verify: Step = {
      name: "the new project's bin/dev verify, which installs the packages first",
      cwd: target,
      argv: [join(target, 'bin/dev'), 'verify'],
    };
    const commit: Step = {
      name: 'the first commit',
      cwd: target,
      argv: ['git', 'commit', '--quiet', '--message', FIRST_COMMIT_MESSAGE],
    };
    const init: Step = {
      name: 'git init',
      cwd: target,
      argv: ['git', 'init', '--quiet', '--initial-branch=master'],
    };
    const initialized = await runInOrder([init], effects);
    if (initialized !== 0) {
      return initialized;
    }
    if (changesRootPackages(checked.files.map(({ path }) => path))) {
      effects.out('== bun install at the root');
      const problem = await installNewRootPackages(target, bun, effects);
      if (problem !== undefined) {
        effects.err(problem);
        return 1;
      }
    }
    const steps: readonly Step[] = [
      ...(hasToolingLayer(args.layers) ? [verify] : []),
      { name: 'git add', cwd: target, argv: ['git', 'add', '--all'] },
      commit,
    ];
    return await runInOrder(steps, effects);
  } catch (error) {
    effects.err(`create failed: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

// Runs the steps up to the first that fails. Returns the exit code, 0 when all
// succeeded.
async function runInOrder(steps: readonly Step[], effects: CreateEffects): Promise<number> {
  for (const step of steps) {
    effects.out(`== ${step.name}`);
    const end = await effects.runStep(step);
    if (end.problem !== undefined) {
      effects.err(`${step.name} failed: ${end.problem}`);
      return end.status === 0 ? 1 : end.status;
    }
  }
  return 0;
}
