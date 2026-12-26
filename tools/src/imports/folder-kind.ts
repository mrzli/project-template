// Copied from mrzli/project-template by its sync. Edit it there.
import { dirname, join } from 'node:path/posix';

// What a folder is to the import rule, which decides what code outside it may
// import from it.

// The files that make a folder a unit, its interface.
export const INDEX_FILES = ['index.ts', 'index.tsx'] as const;

// The name of a file of code, TypeScript or JavaScript.
export const CODE_FILE = /\.[cm]?[jt]sx?$/;

export const FOLDER_KINDS = ['unit', 'group'] as const;
export type FolderKind = (typeof FOLDER_KINDS)[number];

// The kind of folder, a path relative to the project, among the project's
// files: a unit has an index file, and a group, at any depth and under any
// name, has no code files of its own, only folders and files that are no code.
// Undefined for a folder that is neither, with code files and no index.
export function folderKind(folder: string, files: ReadonlySet<string>): FolderKind | undefined {
  if (INDEX_FILES.some((index) => files.has(join(folder, index)))) {
    return 'unit';
  }
  const hasCode = [...files].some((file) => dirname(file) === folder && CODE_FILE.test(file));
  return hasCode ? undefined : 'group';
}
