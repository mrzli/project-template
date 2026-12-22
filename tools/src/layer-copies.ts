import { join } from 'node:path';

import type { TemplateFile } from './files';
import { type Layers, LAYERS_FOLDER } from './layers';
import { type FilesPlan, type OwnedChange, planFileCopies } from './owned-copies';
import { changeLines } from './sync';

// The files and folders of a layer that copy those of another layer, so that
// the template keeps one source for both, and the check that each copy equals
// its source, which bin/dev verify runs. Pure: template.ts reads the layers.

// A file or folder of a layer, by its path in a project.
export interface LayerPath {
  readonly layer: string;
  readonly path: string;
}

// A layer's file or folder that copies another layer's.
export interface LayerCopy {
  readonly source: LayerPath;
  readonly copy: LayerPath;
}

// The copies in the template: the tooling layer's tools/ is TypeScript in
// every project, so it has the TypeScript rules, compiler options and lint
// rules of languages/typescript.
export const LAYER_COPIES: readonly LayerCopy[] = [
  {
    source: { layer: 'languages/typescript', path: 'docs/conventions/shared/typescript' },
    copy: { layer: 'tooling', path: 'tools/docs/conventions/shared/typescript' },
  },
  {
    source: { layer: 'languages/typescript', path: 'tsconfig.base.json' },
    copy: { layer: 'tooling', path: 'tools/tsconfig.base.json' },
  },
  {
    source: { layer: 'languages/typescript', path: '.oxlintrc.base.json' },
    copy: { layer: 'tooling', path: 'tools/.oxlintrc.base.json' },
  },
];

// What makes each copy equal to its source, by path relative to this
// repository: none when every copy equals its source. A layer that the
// template lacks has no files.
export function layerCopiesPlan(layers: Layers, copies: readonly LayerCopy[]): FilesPlan {
  const plans = copies.map(({ source, copy }) =>
    planFileCopies(
      repositoryFiles(copy.layer, copiedFiles(layers, source, copy)),
      repositoryFiles(copy.layer, filesAt(layers, copy)),
    ),
  );
  return {
    changes: plans.flatMap(({ changes }) => changes),
    writes: plans.flatMap(({ writes }) => writes),
    removals: plans.flatMap(({ removals }) => removals),
  };
}

// The layers with each copy equal to its source, as a refresh would leave
// them. A layer that the template lacks stays missing.
export function refreshedLayers(layers: Layers, copies: readonly LayerCopy[]): Layers {
  const refreshed = new Map(layers);
  for (const { source, copy } of copies) {
    const layer = refreshed.get(copy.layer);
    if (layer === undefined) {
      continue;
    }
    const kept = [...layer.files].filter(([path]) => !isAt(path, copy.path));
    const sourced = copiedFiles(refreshed, source, copy);
    refreshed.set(copy.layer, { ...layer, files: new Map([...kept, ...sourced]) });
  }
  return refreshed;
}

// The commit message of a refresh of the copies that changes changed.
export function layerCopiesCommitMessage(changes: readonly OwnedChange[]): string {
  return [
    "Refresh the layers' copies of other layers' files from their sources",
    '',
    ...changeLines(changes, false).map((line) => line.trim()),
  ].join('\n');
}

// The files that a copy equal to its source has, by their path in a project.
function copiedFiles(
  layers: Layers,
  source: LayerPath,
  copy: LayerPath,
): Map<string, TemplateFile> {
  return new Map(
    [...filesAt(layers, source)].map(
      ([path, file]) => [`${copy.path}${path.slice(source.path.length)}`, file] as const,
    ),
  );
}

// The file at a layer's path, or the files below it when it is a folder, by
// their path in a project.
function filesAt(layers: Layers, { layer, path: root }: LayerPath): Map<string, TemplateFile> {
  return new Map([...(layers.get(layer)?.files ?? [])].filter(([path]) => isAt(path, root)));
}

// Whether a file's path is the given path or below it.
function isAt(path: string, root: string): boolean {
  return path === root || path.startsWith(`${root}/`);
}

// A layer's files, by their path relative to this repository.
function repositoryFiles(
  layer: string,
  files: ReadonlyMap<string, TemplateFile>,
): Map<string, TemplateFile> {
  return new Map(
    [...files].map(([path, file]) => [join(LAYERS_FOLDER, layer, path), file] as const),
  );
}
