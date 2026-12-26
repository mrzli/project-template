// Copied from mrzli/project-template by its sync. Edit it there.
import { basename, dirname, join, relative } from 'node:path/posix';

import { CODE_FILE, folderKind, INDEX_FILES } from './folder-kind';
import { resolveFolder, resolveImport } from './resolve-import';

// The rule on the paths of relative imports, between units and groups, as
// docs/conventions/shared/typescript/code-style.md states it. Pure.

const relativeSpecifier = /^\.\.?(\/|$)/;

// A specifier that ends in /, . or .. names a folder, even beside a file of the
// folder's name.
const folderSpecifier = /(^|\/)(\.\.?)?$/;

const indexFiles: readonly string[] = INDEX_FILES;

// The problem with importing specifier in the file at importer, given the
// project's files, both as paths relative to the project, or undefined when
// there is none. An import of a package, or of a file that the project does not
// have, has none: the type check reports the second.
export function importProblem(
  importer: string,
  specifier: string,
  files: ReadonlySet<string>,
): string | undefined {
  if (!relativeSpecifier.test(specifier)) {
    return undefined;
  }
  const from = dirname(importer);
  // A query, such as ?raw, is the bundler's and no part of the path.
  const written = specifier.replace(/\?.*$/, '');
  const path = join(from, written).replace(/\/$/, '');
  const resolve = folderSpecifier.test(written) ? resolveFolder : resolveImport;
  const target = resolve(path, files);
  if (target === undefined) {
    return undefined;
  }
  const isIndex = indexFiles.includes(basename(target.file));
  if (isIndex && isAtOrAbove(dirname(target.file), from)) {
    return `'${specifier}' is the index of this folder or of one above it. Import the file that has what you need.`;
  }
  // The folders that the path goes down into after its ../ steps, and what it
  // ends at.
  const down = relative(`/${from}`, `/${path}`)
    .split('/')
    .filter((step) => step !== '' && step !== '..');
  // The outermost folder on the way that the path cannot just pass through.
  const closed = foldersAbove(path, down.length - 1).find(
    (folder) => folderKind(folder, files) !== 'group',
  );
  if (closed === undefined) {
    return undefined;
  }
  if (folderKind(closed, files) !== 'unit') {
    return `'${specifier}' goes into ${closed}/, which has code of its own and no index.ts. Give it an index.ts that exports what others use, or move what is shared out of it.`;
  }
  const namesIndex = !target.isFolder && isIndex && closed === dirname(path);
  if (!namesIndex) {
    return `'${specifier}' goes inside the unit ${closed}/. Import the folder, not what is inside it.`;
  }
  // Node cannot import a folder, so it names the index with its extension.
  return CODE_FILE.test(path)
    ? undefined
    : `'${specifier}' names the index of the unit ${closed}/. Import the folder.`;
}

// The count closest folders above path, the outermost first.
function foldersAbove(path: string, count: number): string[] {
  const folders: string[] = [];
  let folder = path;
  for (let step = 0; step < count; step += 1) {
    folder = dirname(folder);
    folders.unshift(folder);
  }
  return folders;
}

function isAtOrAbove(folder: string, other: string): boolean {
  return folder === '.' || other === folder || other.startsWith(`${folder}/`);
}
