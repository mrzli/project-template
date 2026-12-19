import { join } from 'node:path';

import type { TemplateFile } from './files';
import { type LayerSet, layerSetPaths } from './layers';

// Reading a project's files: from a checkout, or from a branch's commit, so
// that sync, its check and init plan from the same reads.

// Where a project's files are read from.
export interface FileSource {
  // The paths of the files below a folder of the project, relative to it.
  readonly listFiles: (folder: string) => Promise<readonly string[]>;
  // A file of the project, or undefined when it is missing.
  readonly readFile: (path: string) => Promise<TemplateFile | undefined>;
}

// What reading a checkout uses of the outside world.
export interface CheckoutEffects {
  // The paths of the files below a folder, relative to it, or none when the
  // folder is missing.
  readonly listFiles: (folder: string) => Promise<readonly string[]>;
  // Reads a file's bytes with its mode as Git stores it, or returns undefined
  // when it is missing.
  readonly readTemplateFile: (path: string) => Promise<TemplateFile | undefined>;
}

// The files of the checkout or worktree in folder.
export function checkoutFiles(folder: string, effects: CheckoutEffects): FileSource {
  return {
    listFiles: (path) => effects.listFiles(join(folder, path)),
    readFile: (path) => effects.readTemplateFile(join(folder, path)),
  };
}

// The text of a project's file, or undefined when it is missing.
export async function readProjectText(
  files: FileSource,
  path: string,
): Promise<string | undefined> {
  const file = await files.readFile(path);
  return file === undefined ? undefined : new TextDecoder().decode(file.bytes);
}

// The project's files that a sync of the layer set reads: at the owned paths,
// below the owned folders, and at the merged paths, with the extra paths too.
export async function readSetFiles(
  files: FileSource,
  set: LayerSet,
  extra: readonly string[],
): Promise<ReadonlyMap<string, TemplateFile>> {
  const below: string[] = [];
  for (const folder of set.folders) {
    below.push(...(await files.listFiles(folder)).map((file) => join(folder, file)));
  }
  const found = new Map<string, TemplateFile>();
  for (const path of new Set([...layerSetPaths(set, below), ...extra])) {
    const file = await files.readFile(path);
    if (file !== undefined) {
      found.set(path, file);
    }
  }
  return found;
}
