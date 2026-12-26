// Copied from mrzli/project-template by its sync. Edit it there.
import { join } from 'node:path/posix';

import { INDEX_FILES } from './folder-kind';

// Which of the project's files an import's path means, as TypeScript and
// bundlers resolve it.

// The extensions that a path without one may stand for, in the order that they
// are tried.
const addedExtensions = ['.ts', '.tsx', '.d.ts', '.js', '.jsx'];

// The extensions of the source files that a path with a JavaScript extension
// may stand for.
const sourceExtensions: ReadonlyMap<string, readonly string[]> = new Map([
  ['.js', ['.ts', '.tsx', '.d.ts']],
  ['.jsx', ['.tsx']],
  ['.mjs', ['.mts']],
  ['.cjs', ['.cts']],
]);

export interface ImportTarget {
  // The file, relative to the project.
  readonly file: string;
  // Whether the path names the file's folder, so that it means its index.
  readonly isFolder: boolean;
}

// The file that path, relative to the project and normalized, means among the
// project's files: the file itself, then the file with an extension added,
// then the source of a JavaScript file name, then the index of the folder.
// Undefined when there is none.
export function resolveImport(path: string, files: ReadonlySet<string>): ImportTarget | undefined {
  const file = fileCandidates(path).find((candidate) => files.has(candidate));
  return file === undefined ? resolveFolder(path, files) : { file, isFolder: false };
}

// The index of the folder at path, for a path that can only mean a folder.
// Undefined when it has none.
export function resolveFolder(path: string, files: ReadonlySet<string>): ImportTarget | undefined {
  const index = INDEX_FILES.map((name) => join(path, name)).find((candidate) =>
    files.has(candidate),
  );
  return index === undefined ? undefined : { file: index, isFolder: true };
}

function fileCandidates(path: string): string[] {
  const substitutes = [...sourceExtensions].flatMap(([extension, sources]) =>
    path.endsWith(extension)
      ? sources.map((source) => `${path.slice(0, -extension.length)}${source}`)
      : [],
  );
  return [path, ...addedExtensions.map((extension) => `${path}${extension}`), ...substitutes];
}
