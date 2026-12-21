import { join } from 'node:path';

import type { TemplateFile } from './files';
import { type Layers, LAYERS_FOLDER } from './layers';
import { type FilesPlan, type OwnedChange, planFileCopies } from './owned-copies';
import { changeLines } from './sync';

// The folders of a layer that copy a folder of another layer, so that the
// template keeps one source for both, and the check that each copy equals its
// source, which bin/dev verify runs. Pure: template.ts reads the layers.

// A folder of a layer, by its path in a project.
export interface LayerFolder {
  readonly layer: string;
  readonly folder: string;
}

// A layer's folder that copies another layer's folder.
export interface LayerCopy {
  readonly source: LayerFolder;
  readonly copy: LayerFolder;
}

// The copies in the template: the tooling layer's tools/ is TypeScript in
// every project, so it has the TypeScript rules of languages/typescript.
export const LAYER_COPIES: readonly LayerCopy[] = [
  {
    source: { layer: 'languages/typescript', folder: 'docs/conventions/shared/typescript' },
    copy: { layer: 'tooling', folder: 'tools/docs/conventions/shared/typescript' },
  },
];

// What makes each copy equal to its source, by path relative to this
// repository: none when every copy equals its source. A layer that the
// template lacks has no files.
export function layerCopiesPlan(layers: Layers, copies: readonly LayerCopy[]): FilesPlan {
  const plans = copies.map(({ source, copy }) => {
    const target = join(LAYERS_FOLDER, copy.layer, copy.folder);
    return planFileCopies(
      new Map(
        [...folderFiles(layers, source)].map(([path, file]) => [join(target, path), file] as const),
      ),
      new Map(
        [...folderFiles(layers, copy)].map(([path, file]) => [join(target, path), file] as const),
      ),
    );
  });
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
    const kept = [...layer.files].filter(([path]) => !path.startsWith(`${copy.folder}/`));
    const sourced = [...folderFiles(refreshed, source)].map(
      ([path, file]) => [`${copy.folder}/${path}`, file] as const,
    );
    refreshed.set(copy.layer, { ...layer, files: new Map([...kept, ...sourced]) });
  }
  return refreshed;
}

// The commit message of a refresh of the copies that changes changed.
export function layerCopiesCommitMessage(changes: readonly OwnedChange[]): string {
  return [
    "Refresh the layers' copies of other layers' folders from their sources",
    '',
    ...changeLines(changes, false).map((line) => line.trim()),
  ].join('\n');
}

// The files below a layer's folder, by their path relative to it.
function folderFiles(layers: Layers, { layer, folder }: LayerFolder): Map<string, TemplateFile> {
  return new Map(
    [...(layers.get(layer)?.files ?? [])]
      .filter(([path]) => path.startsWith(`${folder}/`))
      .map(([path, file]) => [path.slice(folder.length + 1), file] as const),
  );
}
