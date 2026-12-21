import { type Command, read, usageError, type Values } from '@mrzli-jslib/cli';

import { type DevInput, ensureNever, linkEffects, readText, runStepCaptured } from './bootstrap';
import { add, create, devProgram, repo, repoCreate, sync, updateDeps } from './commands';
import {
  fetchText,
  listFiles,
  makeLink,
  makeTemporaryFolder,
  pathKind,
  readCommittedFile,
  readTemplateFile,
  removeFile,
  removeFolder,
  runStep,
  withScratchFolder,
  writeFileWithMode,
  writeText,
} from './effects';
import { descriptionProblem, parseLayerList } from './project-target';
import { runAdd, type AddEffects } from './run-add';
import { runCreate, type CreateEffects } from './run-create';
import { runLayers, type LayersEffects } from './run-layers';
import { runRepoCreate } from './run-repo-create';
import { runSync, type SyncEffects, type SyncPlaces } from './run-sync';
import { runUnfilled, type UnfilledEffects } from './run-unfilled';
import { runUpdateDeps, type UpdateDepsEffects } from './run-update-deps';
import { runVerify, type VerifyEffects } from './run-verify';
import { runVerifyLayers, type VerifyLayersEffects } from './run-verify-layers';
import { onlyNames } from './sync';

// bin/dev's words, read by the declaration in commands.ts, and each command
// mapped to the code that runs it. src/dev.ts calls runDev after the install
// check.

// The values of the command given.
type Given = Values<typeof devProgram>['subcommand'];

// What the commands use of the outside world.
type DevEffects = VerifyEffects &
  VerifyLayersEffects &
  CreateEffects &
  AddEffects &
  LayersEffects &
  UnfilledEffects &
  SyncEffects &
  UpdateDepsEffects & { readonly writeOut: (chunk: Uint8Array | string) => void };

// Reads the words and runs the command they name, or answers the completion,
// shows the help or reports a usage error (exit code 2). Returns the exit
// code. A bare bin/dev shows the full help as an error, with exit code 2.
export async function runDev(input: DevInput): Promise<number> {
  const effects: DevEffects = {
    ...input.output,
    runStep: (step) => runStep(step, input.environment),
    readText,
    writeText,
    readTemplateFile,
    writeFile: writeFileWithMode,
    removeFile,
    removeFolder,
    withScratchFolder: (use) => withScratchFolder(input.temporaryFolder, use),
    makeTemporaryFolder: (prefix) => makeTemporaryFolder(input.temporaryFolder, prefix),
    makeLink,
    link: linkEffects,
    fetchText,
    now: input.now,
    listFiles,
    pathKind,
    runStepCaptured: (step) => runStepCaptured(step, input.environment),
    readCommittedFile: (folder, object) => readCommittedFile(folder, object, input.environment),
  };
  const result = await read(devProgram, input.words, input.width);
  switch (result.outcome) {
    case 'completion': {
      effects.writeOut(result.text);
      return 0;
    }
    case 'help': {
      effects.out(result.text);
      return 0;
    }
    case 'error': {
      effects.err(result.message);
      return result.exitCode;
    }
    case 'parsed': {
      return runCommand(result.values.subcommand, input, effects);
    }
    default: {
      return ensureNever(result);
    }
  }
}

function runCommand(given: Given, input: DevInput, effects: DevEffects): Promise<number> {
  switch (given.name) {
    case 'verify': {
      return runVerify(placesOf(input), effects);
    }
    case 'verify-layers': {
      return runVerifyLayers(input.projectFolder, input.ownerFolder, effects);
    }
    case 'create': {
      const list = parseLayerList(given.options.layers);
      if (list.kind === 'problem') {
        return Promise.resolve(reportUsage(input, effects, create, [], list.message));
      }
      const problem = descriptionProblem(given.options.description);
      if (problem !== undefined) {
        return Promise.resolve(reportUsage(input, effects, create, [], problem));
      }
      return runCreate(
        input.projectFolder,
        input.workingFolder,
        {
          path: given.positionals.path,
          layers: list.names,
          description: given.options.description,
          visibility: given.options.repo,
        },
        effects,
      );
    }
    case 'repo': {
      const problem = descriptionProblem(given.subcommand.options.description);
      if (problem !== undefined) {
        return Promise.resolve(reportUsage(input, effects, repoCreate, [repo.name], problem));
      }
      return runRepoCreate(
        input.workingFolder,
        {
          path: given.subcommand.positionals.path,
          visibility: given.subcommand.options.visibility,
          description: given.subcommand.options.description,
        },
        effects,
      );
    }
    case 'add': {
      const list = parseLayerList(given.positionals.layers);
      if (list.kind === 'problem') {
        return Promise.resolve(reportUsage(input, effects, add, [], list.message));
      }
      return runAdd(
        input.projectFolder,
        input.workingFolder,
        { path: given.positionals.path, layers: list.names },
        effects,
      );
    }
    case 'layers': {
      return runLayers(input.projectFolder, effects);
    }
    case 'unfilled': {
      return runUnfilled(input.projectFolder, input.workingFolder, given.positionals.path, effects);
    }
    case 'sync': {
      const only = onlyNames(given.options.only);
      if (only.kind === 'problem') {
        return Promise.resolve(reportUsage(input, effects, sync, [], only.message));
      }
      return runSync(
        placesOf(input),
        { paths: given.positionals.path, only: only.names, check: given.options.check },
        effects,
      );
    }
    case 'update-deps': {
      const only = onlyNames(given.options.only);
      if (only.kind === 'problem') {
        return Promise.resolve(reportUsage(input, effects, updateDeps, [], only.message));
      }
      return runUpdateDeps(
        placesOf(input),
        { only: only.names, check: given.options.check },
        effects,
      );
    }
    default: {
      return ensureNever(given);
    }
  }
}

function placesOf(input: DevInput): SyncPlaces {
  return {
    repositoryFolder: input.projectFolder,
    ownerFolder: input.ownerFolder,
    workingFolder: input.workingFolder,
    bun: input.bun,
  };
}

// Reports a problem with the words of a command, with its usage, and returns
// the exit code. parents are the names of the commands above it, such as repo.
function reportUsage(
  input: DevInput,
  effects: DevEffects,
  command: Command,
  parents: readonly string[],
  problem: string,
): number {
  const error = usageError(command, [devProgram.name, ...parents], problem, input.width);
  effects.err(error.message);
  return error.exitCode;
}
