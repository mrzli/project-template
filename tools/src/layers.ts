import { basename, dirname, join } from 'node:path';

import { isRecord } from './bootstrap';
import { comparePaths, decodeUtf8, type TemplateFile } from './files';
import { isBlockBegin, isBlockEnd } from './merge';

// The template's layers: each folder under layers/ that holds a sync.json is a
// layer, named by its path below layers/, such as base or languages/rust, and
// a folder without one only groups layers. A layer's files sit in its folder
// at their paths in a project, and its sync.json says which of them it owns,
// which it starts, and which files it merges its parts into. Pure: template.ts
// reads the files.

// The layers' folder, relative to this repository.
export const LAYERS_FOLDER = 'layers';

// A layer's manifest, relative to its folder. It is not a project file.
export const LAYER_MANIFEST = 'sync.json';

// The layer of bin/dev and tools/, whose package.json pins the dev
// dependencies that update-deps moves, and whose verify sync runs.
export const TOOLING_LAYER = 'tooling';

// Whether the layers named have the tooling layer, so that a project made of
// them has bin/dev with its verify.
export function hasToolingLayer(names: readonly string[]): boolean {
  return names.includes(TOOLING_LAYER);
}

// The tooling layer's package.json, relative to a project.
export const TOOLING_PACKAGE = 'tools/package.json';

// The layer of a Rust project.
export const RUST_LAYER = 'languages/rust';

// The layer of a TypeScript monorepo.
export const TYPESCRIPT_WORKSPACE_LAYER = 'workspaces/typescript';

// The Rust layer's file that pins the Rust version, relative to a project.
export const RUST_TOOLCHAIN = 'rust-toolchain.toml';

// A JSON file that layers merge their parts into: the fields whose whole value
// the layer owns, the objects whose entries it owns, and the lists of texts whose
// items it adds, where a project and other layers may add more to both.
export interface JsonMerge {
  readonly path: string;
  readonly fields: readonly string[];
  readonly objects: readonly string[];
  readonly lists: readonly string[];
}

// A text file that layers merge their lines into, in a block between two
// comment lines that start with comment, such as #.
export interface TextMerge {
  readonly path: string;
  // The layer's file that holds its lines for the block, by its path in the
  // layer, such as gitignore.lines. It is no project file, so its name is one
  // that no tool reads in place.
  readonly source: string;
  readonly comment: string;
}

// What a layer's sync.json says.
export interface LayerManifest {
  // The layer's purpose, on one line.
  readonly description: string;
  // The layers that a project with this layer must have too.
  readonly requires: readonly string[];
  // Owned files and folders: sync overwrites them, and an owned folder holds
  // no other files in a project.
  readonly owned: {
    readonly files: readonly string[];
    readonly folders: readonly string[];
  };
  // Starting files: copied once, then the project's own.
  readonly starting: readonly string[];
  // Merged files: sync keeps the layer's parts of them current. The layer's
  // file at a JSON merge's path holds its values, and may also be its
  // starting file; its file at a text merge's source holds its lines.
  readonly merged: {
    readonly json: readonly JsonMerge[];
    readonly text: readonly TextMerge[];
  };
}

// A layer of the template.
export interface Layer {
  // Its path below layers/, such as languages/rust.
  readonly path: string;
  readonly manifest: LayerManifest;
  // Its files, without its sync.json, by their path in a project.
  readonly files: ReadonlyMap<string, TemplateFile>;
}

// The template's layers, by path.
export type Layers = ReadonlyMap<string, Layer>;

export const LAYER_MANIFEST_READ_KINDS = ['manifest', 'problem'] as const;
export type LayerManifestReadKind = (typeof LAYER_MANIFEST_READ_KINDS)[number];

export interface LayerManifestReadBase {
  readonly kind: LayerManifestReadKind;
}

export interface LayerManifestReadManifest extends LayerManifestReadBase {
  readonly kind: 'manifest';
  readonly manifest: LayerManifest;
}

export interface LayerManifestReadProblem extends LayerManifestReadBase {
  readonly kind: 'problem';
  // What is wrong, after the manifest's name, such as "has no requires list
  // of texts".
  readonly message: string;
}

// A layer's manifest that was read, or why it could not be.
export type LayerManifestRead = LayerManifestReadManifest | LayerManifestReadProblem;

// Reads a layer's manifest from its text.
export function readLayerManifest(text: string): LayerManifestRead {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return manifestProblem('is not valid JSON');
  }
  if (!isRecord(parsed)) {
    return manifestProblem('is not an object');
  }
  const { description, requires, owned, starting, merged } = parsed;
  if (typeof description !== 'string') {
    return manifestProblem('has no description text');
  }
  if (!isTextList(requires)) {
    return manifestProblem('has no requires list of texts');
  }
  if (!isRecord(owned) || !isTextList(owned['files']) || !isTextList(owned['folders'])) {
    return manifestProblem('has no owned object with files and folders lists of texts');
  }
  if (!isTextList(starting)) {
    return manifestProblem('has no starting list of texts');
  }
  if (!isRecord(merged) || !Array.isArray(merged['json']) || !Array.isArray(merged['text'])) {
    return manifestProblem('has no merged object with json and text lists');
  }
  const jsonMerges = (merged['json'] as readonly unknown[]).map(readJsonMerge);
  const textMerges = (merged['text'] as readonly unknown[]).map(readTextMerge);
  if (!jsonMerges.every((entry) => entry !== undefined)) {
    return manifestProblem(
      'has a merged.json entry that is not an object with a path text and the lists of texts fields, objects and lists',
    );
  }
  if (!textMerges.every((entry) => entry !== undefined)) {
    return manifestProblem(
      'has a merged.text entry that is not an object with path, source and comment texts',
    );
  }
  return {
    kind: 'manifest',
    manifest: {
      description,
      requires,
      owned: { files: owned['files'], folders: owned['folders'] },
      starting,
      merged: { json: jsonMerges, text: textMerges },
    },
  };
}

function readJsonMerge(value: unknown): JsonMerge | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { path, fields, objects, lists } = value;
  return typeof path === 'string' && isTextList(fields) && isTextList(objects) && isTextList(lists)
    ? { path, fields, objects, lists }
    : undefined;
}

function readTextMerge(value: unknown): TextMerge | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { path, source, comment } = value;
  return typeof path === 'string' &&
    typeof source === 'string' &&
    source !== '' &&
    typeof comment === 'string' &&
    comment !== ''
    ? { path, source, comment }
    : undefined;
}

function manifestProblem(text: string): LayerManifestReadProblem {
  return { kind: 'problem', message: `${LAYER_MANIFEST} ${text}` };
}

function isTextList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

// The files under layers/, grouped by the layer they belong to.
export interface LayerFolders {
  // Each layer's files, relative to its folder, its sync.json included, by
  // the layer's path.
  readonly layers: ReadonlyMap<string, readonly string[]>;
  // Files that belong to no layer, and layers inside layers, as lines to show.
  readonly problems: readonly string[];
}

// Groups the paths of the files under layers/, relative to it, by layer: each
// folder that holds a sync.json is a layer, and every other file must sit in
// one. A layer may not sit inside another, nor be layers/ itself.
export function groupLayerFiles(paths: readonly string[]): LayerFolders {
  const layerPaths = paths
    .filter((path) => path === LAYER_MANIFEST || path.endsWith(`/${LAYER_MANIFEST}`))
    .map((path) => dirname(path));
  const problems: string[] = [];
  const files = new Map<string, string[]>(layerPaths.map((path) => [path, []]));
  for (const path of layerPaths) {
    if (path === '.') {
      problems.push(`${LAYERS_FOLDER}/${LAYER_MANIFEST}: ${LAYERS_FOLDER}/ itself is no layer`);
      continue;
    }
    const outer = layerPaths.find((other) => other !== path && path.startsWith(`${other}/`));
    if (outer !== undefined) {
      problems.push(
        `${LAYERS_FOLDER}/${path} is a layer inside the layer ${LAYERS_FOLDER}/${outer}`,
      );
    }
  }
  for (const path of paths) {
    const layer = layerPaths
      .filter((candidate) => candidate !== '.' && path.startsWith(`${candidate}/`))
      .toSorted((left, right) => right.length - left.length)[0];
    if (layer === undefined) {
      problems.push(`${LAYERS_FOLDER}/${path} is in no layer: no folder above it has a sync.json`);
    } else {
      files.get(layer)?.push(path.slice(layer.length + 1));
    }
  }
  files.delete('.');
  return { layers: files, problems };
}

// What a layer does with a path of a project.
type Role = 'owned' | 'starting' | 'json' | 'text';

// The paths that a layer claims, with what it does with each, without the
// files of its owned folders.
function claims(manifest: LayerManifest): readonly (readonly [string, Role])[] {
  return [
    ...manifest.owned.files.map((path) => [path, 'owned'] as const),
    ...manifest.starting.map((path) => [path, 'starting'] as const),
    ...manifest.merged.json.map(({ path }) => [path, 'json'] as const),
    ...manifest.merged.text.map(({ path }) => [path, 'text'] as const),
  ];
}

// The files of a layer below its owned folders, by path.
function folderFiles(layer: Layer): string[] {
  return [...layer.files.keys()].filter((path) =>
    layer.manifest.owned.folders.some((folder) => path.startsWith(`${folder}/`)),
  );
}

// Whether two roles of one path go together: a file that a layer merges into
// may be a layer's starting file, and several layers may merge into one file
// of the same kind.
function rolesFit(left: Role, right: Role, sameLayer: boolean): boolean {
  const pair = new Set([left, right]);
  if (pair.size === 2) {
    return pair.has('starting') && (pair.has('json') || pair.has('text'));
  }
  return !sameLayer && (left === 'json' || left === 'text');
}

// The problems with the template's layers, as lines to show: none when every
// layer is sound. It checks each layer's description, its requirements, that
// its sync.json lists exactly its files, that no two layers own or start the
// same path, save two that both start it and that no project can need
// together, and that their merged parts do not overlap.
export function layerProblems(layers: Layers): string[] {
  return [
    ...[...layers.values()].flatMap((layer) => [
      ...descriptionProblems(layer),
      ...requirementProblems(layer, layers),
      ...coverageProblems(layer),
    ]),
    ...cycleProblems(layers),
    ...overlapProblems(layers),
    ...mergeProblems(layers),
  ];
}

function where(layer: Layer): string {
  return `${LAYERS_FOLDER}/${layer.path}/${LAYER_MANIFEST}`;
}

function descriptionProblems(layer: Layer): string[] {
  const { description } = layer.manifest;
  return description.trim() === '' || description.includes('\n')
    ? [`${where(layer)}: description must be one line of text`]
    : [];
}

function requirementProblems(layer: Layer, layers: Layers): string[] {
  return layer.manifest.requires.flatMap((required) => {
    if (required === layer.path) {
      return [`${where(layer)}: the layer requires itself`];
    }
    return layers.has(required) ? [] : [`${where(layer)}: requires the unknown layer ${required}`];
  });
}

// The problems with a layer's files against its sync.json: a file it does not
// list, a listed file or folder that is missing, and a path that it lists in
// two roles that do not go together.
function coverageProblems(layer: Layer): string[] {
  const { manifest } = layer;
  const listed = claims(manifest);
  const sources = manifest.merged.text.map(({ source }) => source);
  // The layer's files that its sync.json lists: not the path of a text merge,
  // which the layer holds as its source, unless it also owns or starts the path.
  const listedPaths = new Set([
    ...listed.filter(([, role]) => role !== 'text').map(([path]) => path),
    ...sources,
  ]);
  const files = [...layer.files.keys()];
  const prefix = `${LAYERS_FOLDER}/${layer.path}`;
  const unlisted = files.filter(
    (file) =>
      !listedPaths.has(file) &&
      !manifest.owned.folders.some((folder) => file.startsWith(`${folder}/`)),
  );
  const missing = [...listedPaths].filter((path) => !layer.files.has(path));
  const emptyFolders = manifest.owned.folders.filter(
    (folder) => !files.some((file) => file.startsWith(`${folder}/`)),
  );
  const ownedFolderClaims = listed.filter(([path]) =>
    manifest.owned.folders.some((folder) => path.startsWith(`${folder}/`)),
  );
  const doubled = roleClashes(
    listed.map(([path, role]) => [path, role, layer.path] as const),
    () => false,
  );
  const projectPaths = new Set(listed.map(([path]) => path));
  const sourceClaims = sources.filter(
    (source) =>
      projectPaths.has(source) ||
      manifest.owned.folders.some((folder) => source.startsWith(`${folder}/`)),
  );
  const gitignores = files.filter((file) => basename(file) === '.gitignore');
  return [
    ...gitignores.map(
      (file) =>
        `${prefix}/${file} is named .gitignore, which Git reads in place: give its lines another name, such as gitignore.lines, as a merged text source`,
    ),
    ...sourceClaims.map(
      (source) => `${where(layer)}: the source ${source} is also a file of the project`,
    ),
    ...unlisted.map((file) => `${prefix}/${file} is not in its ${LAYER_MANIFEST}`),
    ...missing.map((file) => `${prefix}/${file} is in its ${LAYER_MANIFEST} but missing`),
    ...emptyFolders.map(
      (folder) => `${prefix}/${folder}/ is in its ${LAYER_MANIFEST} but has no files`,
    ),
    ...ownedFolderClaims.map(
      ([path]) => `${where(layer)}: ${path} sits in an owned folder, which owns it already`,
    ),
    ...doubled.map(({ path }) => `${where(layer)}: lists ${path} in two roles`),
  ];
}

interface Clash {
  readonly path: string;
  readonly layers: readonly string[];
}

// The paths that the claims give roles that do not go together. Two layers may
// both start a path when exclusive says that a project takes only one of them.
function roleClashes(
  all: readonly (readonly [string, Role, string])[],
  exclusive: (left: string, right: string) => boolean,
): Clash[] {
  const clashes: Clash[] = [];
  for (const [index, [path, role, layer]] of all.entries()) {
    for (const [otherPath, otherRole, otherLayer] of all.slice(index + 1)) {
      const alternatives =
        role === 'starting' && otherRole === 'starting' && exclusive(layer, otherLayer);
      if (path === otherPath && !alternatives && !rolesFit(role, otherRole, layer === otherLayer)) {
        clashes.push({ path, layers: [...new Set([layer, otherLayer])] });
      }
    }
  }
  return clashes.filter(
    (clash, index) => clashes.findIndex(({ path }) => path === clash.path) === index,
  );
}

// The problems with paths that two layers both own or start, and with a path
// of one layer inside another layer's owned folder.
function overlapProblems(layers: Layers): string[] {
  const all = [...layers.values()].flatMap((layer) => [
    ...claims(layer.manifest).map(([path, role]) => [path, role, layer.path] as const),
    ...folderFiles(layer).map((path) => [path, 'owned', layer.path] as const),
  ]);
  // What each layer needs: itself and all that it requires. No layer needs two
  // layers of which a project takes only one.
  const needs = [...layers.keys()].map((name) => requiredLayers(layers, [name]));
  function exclusive(left: string, right: string): boolean {
    return !needs.some((needed) => needed.has(left) && needed.has(right));
  }
  const across = roleClashes(all, exclusive).filter((clash) => clash.layers.length > 1);
  const inFolders = [...layers.values()].flatMap((layer) =>
    layer.manifest.owned.folders.flatMap((folder) =>
      all
        .filter(([path, , other]) => other !== layer.path && path.startsWith(`${folder}/`))
        .map(
          ([path, , other]) =>
            `${LAYERS_FOLDER}/${other} has ${path}, inside the folder ${folder} that ${layer.path} owns`,
        ),
    ),
  );
  return [
    ...across.map(
      ({ path, layers: both }) =>
        `The layers ${both.join(' and ')} both own or start ${path}, or merge into it differently`,
    ),
    ...inFolders,
  ];
}

// The problems with merged files: a layer's JSON parts that its file lacks,
// two layers that own the same field or entry of one JSON file, or one the
// field and the other its entries, and layers that mark one text file's
// block with different comments.
function mergeProblems(layers: Layers): string[] {
  const problems: string[] = [];
  const owners = new Map<string, string>();
  const comments = new Map<string, string>();
  for (const layer of layers.values()) {
    for (const merge of layer.manifest.merged.json) {
      const parts = jsonParts(layer, merge);
      if (typeof parts === 'string') {
        problems.push(parts);
        continue;
      }
      for (const part of parts) {
        const key = `${merge.path}\0${part}`;
        const owner = owners.get(key);
        if (owner === undefined) {
          owners.set(key, layer.path);
        } else {
          problems.push(`The layers ${owner} and ${layer.path} both own ${part} in ${merge.path}`);
        }
      }
    }
    for (const merge of layer.manifest.merged.text) {
      problems.push(...textSourceProblems(layer, merge));
      const comment = comments.get(merge.path);
      if (comment === undefined) {
        comments.set(merge.path, merge.comment);
      } else if (comment !== merge.comment) {
        problems.push(`The layers mark the block of ${merge.path} with different comments`);
      }
    }
  }
  return [...problems, ...fieldObjectProblems(layers)];
}

// The problems with a field of a JSON file whose whole value one layer owns
// and whose entries or items a layer, the same or another, owns as an object or
// a list, which each layer's sync would overwrite for the other.
function fieldObjectProblems(layers: Layers): string[] {
  const merges = [...layers.values()].flatMap((layer) =>
    layer.manifest.merged.json.map((merge) => ({ layer: layer.path, merge })),
  );
  return merges.flatMap(({ layer, merge }) =>
    merge.fields.flatMap((field) =>
      merges
        .filter(
          (other) =>
            other.merge.path === merge.path &&
            [...other.merge.objects, ...other.merge.lists].includes(field),
        )
        .map(
          (other) =>
            `The layer ${layer} owns the field ${field} of ${merge.path}, whose entries ${other.layer} owns`,
        ),
    ),
  );
}

// The problems with a layer's lines for a text file's block: a source that is
// not UTF-8 text, a line that a sync would take for a mark of the block, and a
// placeholder, which a sync would not fill.
function textSourceProblems(layer: Layer, merge: TextMerge): string[] {
  const prefix = `${LAYERS_FOLDER}/${layer.path}/${merge.source}`;
  const file = layer.files.get(merge.source);
  if (file === undefined) {
    // The coverage check reports a missing source.
    return [];
  }
  const text = decodeUtf8(file.bytes);
  if (text === undefined) {
    return [`${prefix} is not UTF-8 text`];
  }
  const lines = textLines(text);
  if (lines.some((line) => isBlockBegin(line, merge.comment) || isBlockEnd(line, merge.comment))) {
    return [`${prefix} has a line that marks the begin or the end of a block`];
  }
  const placeholder = placeholderIn(lines);
  return placeholder === undefined
    ? []
    : [
        `${prefix} has a placeholder in its lines for the block, which sync does not fill: ${placeholder}`,
      ];
}

// The first placeholder, such as {{name}}, in a JSON value, or undefined when
// it holds none.
function placeholderIn(value: unknown): string | undefined {
  return /\{\{[^{}]*\}\}/.exec(JSON.stringify(value) ?? '')?.[0];
}

// The parts of a JSON file that a layer owns, as names such as type,
// scripts.test or extends[./base.json], or the problem with its file, such as a placeholder in an
// owned value, which a sync would not fill.
function jsonParts(layer: Layer, merge: JsonMerge): string[] | string {
  const prefix = `${LAYERS_FOLDER}/${layer.path}/${merge.path}`;
  const file = layer.files.get(merge.path);
  const text = file === undefined ? undefined : decodeUtf8(file.bytes);
  if (text === undefined) {
    return `${prefix} is missing or not UTF-8 text`;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return `${prefix} is not valid JSON`;
  }
  if (!isRecord(json)) {
    return `${prefix} is not a JSON object`;
  }
  const lacking = merge.fields.find((field) => !Object.hasOwn(json, field));
  if (lacking !== undefined) {
    return `${prefix} has no ${lacking}`;
  }
  const parts = [...merge.fields];
  const values = merge.fields.map((field) => json[field]);
  for (const object of merge.objects) {
    const entries = json[object];
    if (!isRecord(entries)) {
      return `${prefix} has no ${object} object`;
    }
    parts.push(...Object.keys(entries).map((key) => `${object}.${key}`));
    values.push(entries);
  }
  for (const list of merge.lists) {
    const items = json[list];
    if (!isTextList(items)) {
      return `${prefix} has no ${list} list of texts`;
    }
    parts.push(...items.map((item) => `${list}[${item}]`));
    values.push(items);
  }
  const placeholder = values.map(placeholderIn).find((found) => found !== undefined);
  return placeholder === undefined
    ? parts
    : `${prefix} has a placeholder in a part it owns, which sync does not fill: ${placeholder}`;
}

// The problems with layers whose requirements form a cycle.
function cycleProblems(layers: Layers): string[] {
  const cyclic = [...layers.keys()].filter((start) =>
    requiredLayers(layers, layers.get(start)?.manifest.requires ?? []).has(start),
  );
  return cyclic.map((path) => `The layer ${path} requires itself through other layers`);
}

// The layers named and all that they require, directly or through another.
export function requiredLayers(layers: Layers, names: readonly string[]): ReadonlySet<string> {
  const found = new Set<string>();
  const pending = [...names];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    if (!found.has(next)) {
      found.add(next);
      pending.push(...(layers.get(next)?.manifest.requires ?? []));
    }
  }
  return found;
}

// The pairs of the layers named that start the same file, so that a project
// takes only one layer of each pair. Each pair once, in the order of names.
export function sameStartPairs(
  layers: Layers,
  names: readonly string[],
): (readonly [string, string])[] {
  function startingOf(name: string): readonly string[] {
    return layers.get(name)?.manifest.starting ?? [];
  }
  const unique = [...new Set(names)];
  return unique.flatMap((left, index) => {
    const paths = new Set(startingOf(left));
    return unique
      .slice(index + 1)
      .filter((right) => startingOf(right).some((path) => paths.has(path)))
      .map((right) => [left, right] as const);
  });
}

// The names among names that are no layer.
export function unknownLayers(layers: Layers, names: readonly string[]): string[] {
  return names.filter((name) => !layers.has(name));
}

// A layer that requires layers which a list lacks.
export interface MissingRequirement {
  readonly layer: string;
  readonly missing: readonly string[];
}

// The layers among names that require a layer which names lacks.
export function missingRequirements(
  layers: Layers,
  names: readonly string[],
): MissingRequirement[] {
  return names.flatMap((layer) => {
    const missing = (layers.get(layer)?.manifest.requires ?? []).filter(
      (required) => !names.includes(required),
    );
    return missing.length === 0 ? [] : [{ layer, missing }];
  });
}

// The names in requires order: each layer after the layers among names that
// it requires, and otherwise in the order given. names are known layers whose
// requirements form no cycle.
export function requiresOrder(layers: Layers, names: readonly string[]): string[] {
  const ordered: string[] = [];
  const left = [...new Set(names)];
  while (left.length > 0) {
    const ready = left.findIndex((name) =>
      (layers.get(name)?.manifest.requires ?? []).every(
        (required) => !left.includes(required) || required === name,
      ),
    );
    const [next] = left.splice(ready === -1 ? 0 : ready, 1);
    if (next !== undefined) {
      ordered.push(next);
    }
  }
  return ordered;
}

// A JSON file's part that one layer owns, with the layer's file.
export interface JsonSource {
  readonly text: string;
  readonly fields: readonly string[];
  readonly objects: readonly string[];
  readonly lists: readonly string[];
}

// A JSON file that the layers of a project merge into.
export interface JsonTarget {
  readonly path: string;
  // The layers' parts, in requires order.
  readonly sources: readonly JsonSource[];
  // The mode of the file when sync makes it.
  readonly mode: number;
}

// A text file that the layers of a project merge their lines into.
export interface TextTarget {
  readonly path: string;
  readonly comment: string;
  // The layers' lines, in requires order.
  readonly lines: readonly string[];
  readonly mode: number;
}

// What a project's layers give it, together.
export interface LayerSet {
  // The owned files, those of the owned folders included, by path.
  readonly owned: ReadonlyMap<string, TemplateFile>;
  readonly folders: readonly string[];
  // The starting files, by path, with their placeholders.
  readonly starting: ReadonlyMap<string, TemplateFile>;
  readonly json: readonly JsonTarget[];
  readonly text: readonly TextTarget[];
}

// What the layers that names lists give a project together, in requires
// order. names are known layers.
export function combineLayers(layers: Layers, names: readonly string[]): LayerSet {
  const owned = new Map<string, TemplateFile>();
  const starting = new Map<string, TemplateFile>();
  const folders: string[] = [];
  const json = new Map<string, { sources: JsonSource[]; mode: number }>();
  const text = new Map<string, { comment: string; lines: string[]; mode: number }>();
  for (const name of requiresOrder(layers, names)) {
    const layer = layers.get(name);
    if (layer === undefined) {
      continue;
    }
    const { manifest } = layer;
    for (const path of [...manifest.owned.files, ...folderFiles(layer)]) {
      const file = layer.files.get(path);
      if (file !== undefined) {
        owned.set(path, file);
      }
    }
    folders.push(...manifest.owned.folders);
    for (const path of manifest.starting) {
      const file = layer.files.get(path);
      if (file !== undefined) {
        starting.set(path, file);
      }
    }
    for (const { path, fields, objects, lists } of manifest.merged.json) {
      const file = layer.files.get(path);
      if (file === undefined) {
        continue;
      }
      const target = json.get(path) ?? { sources: [], mode: file.mode };
      target.sources.push({ text: new TextDecoder().decode(file.bytes), fields, objects, lists });
      json.set(path, target);
    }
    for (const { path, source, comment } of manifest.merged.text) {
      const file = layer.files.get(source);
      if (file === undefined) {
        continue;
      }
      const target = text.get(path) ?? { comment, lines: [], mode: file.mode };
      target.lines.push(...textLines(new TextDecoder().decode(file.bytes)));
      text.set(path, target);
    }
  }
  return {
    owned,
    folders,
    starting,
    json: [...json].map(([path, target]) => ({ path, ...target })),
    text: [...text].map(([path, target]) => ({ path, ...target })),
  };
}

// The lines of a text, without the empty line after its final newline.
export function textLines(text: string): string[] {
  const lines = text.split('\n');
  return lines.at(-1) === '' ? lines.slice(0, -1) : lines;
}

// The paths of a project that a sync of a layer set reads: the owned files,
// belowFolders, the project's files below the owned folders, and the merged
// files.
export function layerSetPaths(set: LayerSet, belowFolders: readonly string[]): string[] {
  return [
    ...new Set([
      ...set.owned.keys(),
      ...belowFolders,
      ...set.json.map(({ path }) => path),
      ...set.text.map(({ path }) => path),
    ]),
  ].toSorted(comparePaths);
}

// The path of a layer's file, relative to this repository.
export function layerFilePath(layer: string, path: string): string {
  return join(LAYERS_FOLDER, layer, path);
}
