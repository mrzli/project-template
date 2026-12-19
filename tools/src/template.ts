import { join } from 'node:path';

import { decodeUtf8, type TemplateFile } from './files';
import {
  groupLayerFiles,
  type Layer,
  LAYER_MANIFEST,
  layerProblems,
  type Layers,
  LAYERS_FOLDER,
  readLayerManifest,
} from './layers';

// Reading the template: every layer under layers/ with its files, checked as
// layerProblems checks them. buildLayers is pure, and readTemplate reads the
// files through the effects it is given.

// What reading the template uses of the outside world.
export interface TemplateEffects {
  // The paths of the files below a folder, relative to it, or none when the
  // folder is missing.
  readonly listFiles: (folder: string) => Promise<readonly string[]>;
  // Reads a file's bytes with its mode as Git stores it, or returns undefined
  // when it is missing.
  readonly readTemplateFile: (path: string) => Promise<TemplateFile | undefined>;
}

export const TEMPLATE_READ_KINDS = ['layers', 'problems'] as const;
export type TemplateReadKind = (typeof TEMPLATE_READ_KINDS)[number];

export interface TemplateReadBase {
  readonly kind: TemplateReadKind;
}

export interface TemplateReadLayers extends TemplateReadBase {
  readonly kind: 'layers';
  readonly layers: Layers;
}

export interface TemplateReadProblems extends TemplateReadBase {
  readonly kind: 'problems';
  // The problems, as lines to show. There is at least one.
  readonly problems: readonly string[];
}

// The template's layers, or the problems that make it unusable.
export type TemplateRead = TemplateReadLayers | TemplateReadProblems;

// The layers of the files under layers/, by their path relative to it, or
// every problem with them.
export function buildLayers(files: ReadonlyMap<string, TemplateFile>): TemplateRead {
  const grouped = groupLayerFiles([...files.keys()]);
  const problems = [...grouped.problems];
  const layers = new Map<string, Layer>();
  for (const [path, paths] of grouped.layers) {
    const manifestFile = files.get(join(path, LAYER_MANIFEST));
    const text = manifestFile === undefined ? undefined : decodeUtf8(manifestFile.bytes);
    const read =
      text === undefined
        ? { kind: 'problem' as const, message: `${LAYER_MANIFEST} is not UTF-8 text` }
        : readLayerManifest(text);
    if (read.kind === 'problem') {
      problems.push(`${LAYERS_FOLDER}/${path}/${read.message}`);
      continue;
    }
    const layerFiles = new Map<string, TemplateFile>();
    for (const file of paths) {
      const found = files.get(join(path, file));
      if (file !== LAYER_MANIFEST && found !== undefined) {
        layerFiles.set(file, found);
      }
    }
    layers.set(path, { path, manifest: read.manifest, files: layerFiles });
  }
  if (problems.length === 0 && layers.size === 0) {
    problems.push(`${LAYERS_FOLDER}/ holds no layer`);
  }
  problems.push(...(problems.length === 0 ? layerProblems(layers) : []));
  return problems.length === 0 ? { kind: 'layers', layers } : { kind: 'problems', problems };
}

// Reads the template in repositoryFolder.
export async function readTemplate(
  repositoryFolder: string,
  effects: TemplateEffects,
): Promise<TemplateRead> {
  const folder = join(repositoryFolder, LAYERS_FOLDER);
  const paths = await effects.listFiles(folder);
  const files = new Map<string, TemplateFile>();
  for (const path of paths) {
    const file = await effects.readTemplateFile(join(folder, path));
    if (file !== undefined) {
      files.set(path, file);
    }
  }
  return buildLayers(files);
}

// The layers with the files of a layer's folder, by path in a project,
// replaced by files, which are relative to the folder.
export function withFolderFiles(
  layers: Layers,
  layerPath: string,
  folder: string,
  files: ReadonlyMap<string, TemplateFile>,
): Layers {
  const layer = layers.get(layerPath);
  if (layer === undefined) {
    return layers;
  }
  const kept = [...layer.files].filter(([path]) => !path.startsWith(`${folder}/`));
  const added = [...files].map(([path, file]) => [join(folder, path), file] as const);
  return new Map([...layers, [layerPath, { ...layer, files: new Map([...kept, ...added]) }]]);
}

// The layers with one file of a layer, by its path in a project, replaced.
export function withLayerFile(
  layers: Layers,
  layerPath: string,
  path: string,
  file: TemplateFile,
): Layers {
  const layer = layers.get(layerPath);
  if (layer === undefined) {
    return layers;
  }
  return new Map([
    ...layers,
    [layerPath, { ...layer, files: new Map([...layer.files, [path, file]]) }],
  ]);
}
