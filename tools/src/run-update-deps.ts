import { dirname, join } from 'node:path';

import { linkManifestLibraries, type Step } from './bootstrap';
import type { Fetched } from './effects';
import { LAYER_COPIES, refreshedLayers } from './layer-copies';
import {
  layerFilePath,
  type Layers,
  RUST_LAYER,
  RUST_TOOLCHAIN,
  TOOLING_LAYER,
  TOOLING_PACKAGE,
} from './layers';
import {
  prepareSync,
  selfSyncProblem,
  type SyncEffects,
  syncProjects,
  type SyncPlaces,
} from './run-sync';
import { RUST_MANIFESTS_URL, rustChange, withRustVersion } from './rust-version';
import type { ProjectQuery } from './sync';
import { withLayerText } from './template';
import { checkEveryLayer, type TemplateCopyEffects } from './template-copy';
import {
  depsCommitMessage,
  depsReportLines,
  depsSummaryLine,
  fillName,
  type PinChange,
  packageName,
  pinChanges,
  readPins,
  type Resolved,
  resolutionManifest,
  type Unfilled,
  unfillName,
  type UpdateDepsArgs,
  type Versions,
  withPins,
} from './update-deps';

// bin/dev update-deps: moves the template's pins to the newest versions that
// the minimum release age of the tooling layer's bunfig.toml allows: the
// tooling layer's dev dependencies, as .meta's libs update-deps does, with its
// lockfile, and the Rust layer's Rust version, which must pass the check of
// verify-layers. It commits them on the current branch, and then syncs the
// projects, this repository always among them, which takes the pins into each
// project with its verify.

// What update-deps uses of the outside world, beyond what sync and the check
// of every layer use.
export interface UpdateDepsEffects extends SyncEffects, TemplateCopyEffects {
  // Fetches the text at a web address.
  readonly fetchText: (url: string) => Promise<Fetched>;
  // The current time, in milliseconds since the epoch.
  readonly now: () => number;
  // Makes a new, empty folder, calls use with its path, and removes the folder
  // afterward.
  readonly withScratchFolder: <Result>(use: (folder: string) => Promise<Result>) => Promise<Result>;
}

// The files beside the tooling layer's package.json that update-deps uses.
const lockfileName = 'bun.lock';
const bunfigName = 'bunfig.toml';

// A layer's file that takes new pins, with its new text.
interface PinnedFile {
  readonly layer: string;
  // Its path in a project.
  readonly path: string;
  readonly text: string;
}

// Updates the template's pins, then syncs the projects. Returns the exit code:
// 1 when anything failed, or for a check, when any newer version exists.
// Every check that can refuse the sync, and the check of a new Rust version,
// runs before the template's new pins are written and committed.
export async function runUpdateDeps(
  places: SyncPlaces,
  args: UpdateDepsArgs,
  effects: UpdateDepsEffects,
): Promise<number> {
  const packageLabel = layerFilePath(TOOLING_LAYER, TOOLING_PACKAGE);
  const packagePath = join(places.repositoryFolder, packageLabel);
  const toolsFolder = dirname(packagePath);
  const bunfigPath = join(toolsFolder, bunfigName);
  const lockPath = join(toolsFolder, lockfileName);
  const packageText = await effects.readText(packagePath);
  const bunfigText = await effects.readText(bunfigPath);
  const lockText = await effects.readText(lockPath);
  const toolchainLabel = layerFilePath(RUST_LAYER, RUST_TOOLCHAIN);
  const toolchainText = await effects.readText(join(places.repositoryFolder, toolchainLabel));
  if (packageText === undefined || bunfigText === undefined || lockText === undefined) {
    effects.err(
      `Could not read ${packageLabel} and the ${bunfigName} and ${lockfileName} beside it.`,
    );
    return 1;
  }
  if (toolchainText === undefined) {
    effects.err(`Could not read ${toolchainLabel}.`);
    return 1;
  }
  const pins = readPins(packageText, packageLabel);
  if (pins.kind === 'problem') {
    effects.err(pins.message);
    return 1;
  }
  const changes = await resolvePins(pins.pins, bunfigText, places, effects);
  if (changes.kind === 'problem') {
    effects.err(`Could not resolve the template's versions: ${changes.message}`);
    return 1;
  }
  const manifests = await effects.fetchText(RUST_MANIFESTS_URL);
  const rust =
    manifests.kind === 'problem'
      ? manifests
      : rustChange({
          toolchain: toolchainText,
          bunfig: bunfigText,
          manifests: manifests.text,
          now: effects.now(),
        });
  if (rust.kind === 'problem') {
    effects.err(`Could not resolve the newest Rust version: ${rust.message}`);
    return 1;
  }
  const moved = [...changes.changes, ...(rust.change === undefined ? [] : [rust.change])];
  depsReportLines(moved, args.check).forEach(effects.out);
  if (moved.length === 0 || args.check) {
    effects.out(depsSummaryLine(moved.length, args.check));
  }
  if (moved.length === 0) {
    return 0;
  }
  if (args.check) {
    return 1;
  }
  // This repository is always synced, so that its own verify keeps passing.
  const query: ProjectQuery = { paths: [], only: args.only, withSelf: true };
  const prepared = await prepareSync(places, query, false, effects);
  if (prepared.kind === 'problem') {
    prepared.problems.forEach(effects.err);
    return prepared.exitCode;
  }
  const newPackage = withPins(packageText, changes.changes);
  const manifestFiles: readonly PinnedFile[] = [
    ...(changes.changes.length === 0
      ? []
      : [{ layer: TOOLING_LAYER, path: TOOLING_PACKAGE, text: newPackage }]),
    ...(rust.change === undefined
      ? []
      : [
          {
            layer: RUST_LAYER,
            path: RUST_TOOLCHAIN,
            text: withRustVersion(toolchainText, rust.change.to),
          },
        ]),
  ];
  // The sync that follows refreshes the layers' copies first, so the pins are
  // checked against the layers as they will be then.
  const self = await selfSyncProblem(
    places,
    prepared.prepared,
    refreshedLayers(withPinnedFiles(prepared.prepared.layers, manifestFiles), LAYER_COPIES),
    effects,
  );
  if (self !== undefined) {
    effects.err(self);
    return 1;
  }
  const files = [...manifestFiles];
  if (changes.changes.length > 0) {
    const newLock = await regenerateLock(newPackage, bunfigText, lockText, places, effects);
    if (newLock.kind === 'problem') {
      effects.err(`Could not update the template's ${lockfileName}: ${newLock.message}`);
      return 1;
    }
    const lockLayerPath = join(dirname(TOOLING_PACKAGE), lockfileName);
    files.push({ layer: TOOLING_LAYER, path: lockLayerPath, text: newLock.text });
  }
  if (rust.change !== undefined) {
    effects.out(`== every layer with Rust ${rust.change.to}`);
    const status = await checkEveryLayer(
      places.repositoryFolder,
      places.ownerFolder,
      refreshedLayers(withPinnedFiles(prepared.prepared.layers, files), LAYER_COPIES),
      effects,
    );
    if (status !== 0) {
      effects.err(
        `The check of every layer failed with Rust ${rust.change.to}, so no pin was changed and nothing was committed.`,
      );
      return 1;
    }
  }
  const paths: string[] = [];
  for (const { layer, path, text } of files) {
    const absolute = join(places.repositoryFolder, layerFilePath(layer, path));
    await effects.writeText(absolute, text);
    paths.push(absolute);
  }
  const committed = await commitTemplate(places.repositoryFolder, paths, moved, effects);
  if (committed !== undefined) {
    effects.err(committed);
    return 1;
  }
  effects.out(depsSummaryLine(moved.length, false));
  effects.out("Committed the template's new pins on the current branch. Syncing the projects.");
  return syncProjects(places, query, false, effects);
}

// The layers with the files that take new pins.
function withPinnedFiles(layers: Layers, files: readonly PinnedFile[]): Layers {
  return files.reduce(
    (result, { layer, path, text }) => withLayerText(result, layer, path, text),
    layers,
  );
}

// The changes that move the registry pins to the newest versions that the
// bunfig.toml text allows: Bun updates a throwaway package.json that holds
// only the pins, with exact pins and its release age, and writes only its
// lockfile, so nothing is installed.
async function resolvePins(
  pins: Versions,
  bunfigText: string,
  places: SyncPlaces,
  effects: UpdateDepsEffects,
): Promise<Resolved> {
  const manifest = resolutionManifest(pins);
  if (manifest === undefined) {
    return { kind: 'changes', changes: [] };
  }
  return effects.withScratchFolder(async (folder) => {
    await effects.writeText(join(folder, 'package.json'), manifest);
    await effects.writeText(join(folder, bunfigName), bunfigText);
    const end = await effects.runStepCaptured({
      name: 'bun update --latest',
      cwd: folder,
      argv: [places.bun, 'update', '--latest', '--lockfile-only', '--silent'],
    });
    if (end.problem !== undefined) {
      return { kind: 'problem', message: `bun update --latest failed: ${end.problem}` };
    }
    const resolved = await effects.readText(join(folder, 'package.json'));
    if (resolved === undefined) {
      return { kind: 'problem', message: 'Bun removed the resolved package.json.' };
    }
    return pinChanges(pins, resolved);
  });
}

// The template's lockfile for its new package.json, which Bun regenerates in a
// throwaway folder with a stand-in project name for the placeholder, and the
// link to the libraries that the package.json needs.
async function regenerateLock(
  packageText: string,
  bunfigText: string,
  lockText: string,
  places: SyncPlaces,
  effects: UpdateDepsEffects,
): Promise<Unfilled> {
  const name = packageName(packageText);
  if (name === undefined) {
    return { kind: 'problem', message: 'The template package.json has no name.' };
  }
  return effects.withScratchFolder(async (folder) => {
    await effects.writeText(join(folder, 'package.json'), fillName(packageText));
    await effects.writeText(join(folder, bunfigName), bunfigText);
    await effects.writeText(join(folder, lockfileName), fillName(lockText));
    const linked = await linkManifestLibraries(
      folder,
      fillName(packageText),
      places.ownerFolder,
      effects.link,
    );
    if (linked.kind === 'problem') {
      return { kind: 'problem', message: `Could not link the libraries: ${linked.problem}` };
    }
    const end = await effects.runStepCaptured({
      name: 'bun install --lockfile-only',
      cwd: folder,
      argv: [places.bun, 'install', '--lockfile-only'],
    });
    if (end.problem !== undefined) {
      return { kind: 'problem', message: `bun install --lockfile-only failed: ${end.problem}` };
    }
    const written = await effects.readText(join(folder, lockfileName));
    if (written === undefined) {
      return { kind: 'problem', message: 'Bun wrote no lockfile.' };
    }
    return unfillName(written, name);
  });
}

// Commits only the paths, absolute, in this repository. Returns what went
// wrong, or undefined.
async function commitTemplate(
  repositoryFolder: string,
  paths: readonly string[],
  changes: readonly PinChange[],
  effects: UpdateDepsEffects,
): Promise<string | undefined> {
  const steps: readonly Step[] = [
    { name: 'git add', cwd: repositoryFolder, argv: ['git', 'add', '--', ...paths] },
    {
      name: 'git commit',
      cwd: repositoryFolder,
      argv: ['git', 'commit', '--quiet', '-m', depsCommitMessage(changes), '--', ...paths],
    },
  ];
  for (const step of steps) {
    const end = await effects.runStepCaptured(step);
    if (end.problem !== undefined) {
      return `${step.name} failed: ${end.problem}`;
    }
  }
  return undefined;
}
