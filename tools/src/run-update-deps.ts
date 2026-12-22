import { dirname, join } from 'node:path';

import { linkManifestLibraries, type Step } from './bootstrap';
import type { Fetched } from './effects';
import { decodeUtf8 } from './files';
import { LAYER_COPIES, refreshedLayers } from './layer-copies';
import { layerPackages, layerVersions, type Versions, withVersions } from './layer-versions';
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
import { readTemplate, withLayerText } from './template';
import { checkEveryLayer, type TemplateCopyEffects } from './template-copy';
import {
  changedVersions,
  depsCommitMessage,
  depsReportLines,
  depsSummaryLine,
  fillName,
  type PinChange,
  packageName,
  pinChanges,
  type Resolved,
  resolutionManifest,
  type Unfilled,
  unfillName,
  type UpdateDepsArgs,
} from './update-deps';

// bin/dev update-deps: moves the template's pins to the newest versions that
// the minimum release age of the tooling layer's bunfig.toml allows: the npm
// packages in every layer's package.json, with the tooling layer's lockfile,
// and the Rust layer's Rust version. New versions outside the tooling layer
// must pass the check of verify-layers. It commits them on the current branch,
// and then syncs the projects, this repository always among them, which takes
// the pins into each project with its verify.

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

// The files beside the tooling layer's package.json that update-deps uses, by
// name and by their path in a project.
const lockfileName = 'bun.lock';
const bunfigName = 'bunfig.toml';
const toolingLockfile = join(dirname(TOOLING_PACKAGE), lockfileName);
const toolingBunfig = join(dirname(TOOLING_PACKAGE), bunfigName);

// A layer's file that takes new pins, with its new text.
interface PinnedFile {
  readonly layer: string;
  // Its path in a project.
  readonly path: string;
  readonly text: string;
}

// Updates the template's pins, then syncs the projects. Returns the exit code:
// 1 when anything failed, or for a check, when any newer version exists.
// Every check that can refuse the sync, and the check of every layer, runs
// before the template's new pins are written and committed.
export async function runUpdateDeps(
  places: SyncPlaces,
  args: UpdateDepsArgs,
  effects: UpdateDepsEffects,
): Promise<number> {
  const template = await readTemplate(places.repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    return 1;
  }
  const { layers } = template;
  const packageText = layerText(layers, TOOLING_LAYER, TOOLING_PACKAGE);
  const bunfigText = layerText(layers, TOOLING_LAYER, toolingBunfig);
  const lockText = layerText(layers, TOOLING_LAYER, toolingLockfile);
  const toolchainText = layerText(layers, RUST_LAYER, RUST_TOOLCHAIN);
  if (packageText === undefined || bunfigText === undefined || lockText === undefined) {
    effects.err(
      `Could not read ${layerFilePath(TOOLING_LAYER, TOOLING_PACKAGE)} and the ${bunfigName} and ${lockfileName} beside it.`,
    );
    return 1;
  }
  if (toolchainText === undefined) {
    effects.err(`Could not read ${layerFilePath(RUST_LAYER, RUST_TOOLCHAIN)}.`);
    return 1;
  }
  const changes = await resolvePins(layerVersions(layers), bunfigText, places, effects);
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
  const versions = changedVersions(changes.changes);
  const packageFiles = layerPackages(prepared.prepared.layers)
    .map((file): PinnedFile => ({ ...file, text: withVersions(file.text, versions) }))
    .filter(({ layer, path, text }) => text !== layerText(prepared.prepared.layers, layer, path));
  const manifestFiles: readonly PinnedFile[] = [
    ...packageFiles,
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
  const newPackage = packageFiles.find(
    ({ layer, path }) => layer === TOOLING_LAYER && path === TOOLING_PACKAGE,
  )?.text;
  if (newPackage !== undefined) {
    const newLock = await regenerateLock(newPackage, bunfigText, lockText, places, effects);
    if (newLock.kind === 'problem') {
      effects.err(`Could not update the template's ${lockfileName}: ${newLock.message}`);
      return 1;
    }
    files.push({ layer: TOOLING_LAYER, path: toolingLockfile, text: newLock.text });
  }
  // This repository's own verify, which the sync runs, checks only the tooling
  // layer's versions.
  if (manifestFiles.some(({ layer }) => layer !== TOOLING_LAYER)) {
    effects.out('== every layer with the new versions');
    const status = await checkEveryLayer(
      places,
      refreshedLayers(withPinnedFiles(prepared.prepared.layers, files), LAYER_COPIES),
      effects,
    );
    if (status !== 0) {
      effects.err(
        'The check of every layer failed with the new versions, so no pin was changed and nothing was committed.',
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

// The text of a layer's file by its path in a project, or undefined when the
// layer lacks it.
function layerText(layers: Layers, layer: string, path: string): string | undefined {
  const file = layers.get(layer)?.files.get(path);
  return file === undefined ? undefined : decodeUtf8(file.bytes);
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
