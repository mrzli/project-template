import { basename, join } from 'node:path';

import { decodeUtf8, type ProjectFile, type TemplateFile } from './files';
import type { LayerSet } from './layers';
import { type FilesPlan, planOwnedCopies } from './owned-copies';

// The files that a project gets when it takes layers: the starting files it
// lacks, with the placeholders filled in, then the owned files, the files of
// the owned folders and the layers' parts of the merged files, as a sync
// would write them. create, add and verify's copy of the template plan with
// planProjectFiles, so they cannot differ in what they copy or refuse.

// The values that the placeholders in the starting files stand for.
export interface Placeholders {
  // The project's repository name, for {{name}}.
  readonly name: string;
  // Its GitHub owner, for {{owner}}.
  readonly owner: string;
  // Its one-sentence description, for {{description}}.
  readonly description: string;
}

// Whether one of the starting files that the project lacks is a file named
// fileName, in any folder, that takes the project's name with {{name}}, so the
// name must fit what that file's tool accepts, such as npm's package name for
// package.json. existing holds the project's files at the paths in starting.
export function takesName(
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
  fileName: string,
): boolean {
  return [...starting].some(
    ([path, { bytes }]) =>
      basename(path) === fileName &&
      !existing.has(path) &&
      new TextDecoder().decode(bytes).includes('{{name}}'),
  );
}

// The text of a starting file with the placeholders filled in.
// It fills them in one pass, so that a value which holds a placeholder's text
// stays as it is.
export function fillPlaceholders(text: string, values: Placeholders): string {
  return text.replaceAll(
    /\{\{(name|owner|description)\}\}/g,
    (_match, key: keyof Placeholders) => values[key],
  );
}

// The values as they stand in a file at path: in a TOML file, such as
// Cargo.toml, where a placeholder stands inside a basic string ("…"), escaped
// for that string, and in any other file as they are.
function valuesFor(path: string, values: Placeholders): Placeholders {
  return path.endsWith('.toml')
    ? {
        name: tomlText(values.name),
        owner: tomlText(values.owner),
        description: tomlText(values.description),
      }
    : values;
}

// The text as the content of a TOML basic string, without its quotes. JSON's
// escapes are all TOML's too, and TOML also needs the delete character escaped.
function tomlText(text: string): string {
  return JSON.stringify(text)
    .slice(1, -1)
    .replaceAll('\u007F', String.raw`\u007F`);
}

// What planProjectFiles takes.
export interface ProjectFilesInput {
  readonly set: LayerSet;
  readonly values: Placeholders;
  // The project's files at the starting paths, the owned paths, below the
  // owned folders, and at the merged paths, which a new project lacks.
  readonly existing: ReadonlyMap<string, TemplateFile>;
}

// The files to write and remove in a project.
export interface ProjectFilesPlan extends FilesPlan {
  // The starting files that the project has already, and keeps.
  readonly kept: readonly string[];
}

export const PROJECT_FILES_KINDS = ['files', 'problems'] as const;
export type ProjectFilesKind = (typeof PROJECT_FILES_KINDS)[number];

export interface ProjectFilesBase {
  readonly kind: ProjectFilesKind;
}

export interface ProjectFilesFiles extends ProjectFilesBase {
  readonly kind: 'files';
  readonly plan: ProjectFilesPlan;
}

export interface ProjectFilesProblems extends ProjectFilesBase {
  readonly kind: 'problems';
  // The problems, as lines to show. There is at least one.
  readonly problems: readonly string[];
}

// What to write in a project, or the problems with the layers that prevent it.
export type ProjectFiles = ProjectFilesFiles | ProjectFilesProblems;

// What the project at input.existing gets from the layer set, or every
// problem: a starting file that is not UTF-8 text or still holds a placeholder
// after the filling, and a merged file that cannot be merged. A starting file
// that the project has already stays as it is.
export function planProjectFiles(input: ProjectFilesInput): ProjectFiles {
  const { set, values, existing } = input;
  const starting: ProjectFile[] = [];
  const kept: string[] = [];
  const problems: string[] = [];
  for (const [path, file] of set.starting) {
    if (existing.has(path)) {
      kept.push(path);
      continue;
    }
    const text = decodeUtf8(file.bytes);
    if (text === undefined) {
      problems.push(`The starting file ${path} is not UTF-8 text`);
      continue;
    }
    const content = fillPlaceholders(text, valuesFor(path, values));
    const leftover = leftoverPlaceholder(content);
    if (leftover === undefined) {
      starting.push({ path, bytes: new TextEncoder().encode(content), mode: file.mode });
    } else {
      problems.push(`The starting file ${path} has an unknown placeholder: ${leftover}`);
    }
  }
  if (problems.length > 0) {
    return { kind: 'problems', problems };
  }
  const project = new Map([...existing, ...starting.map((file) => [file.path, file] as const)]);
  const owned = planOwnedCopies(set, project);
  if (owned.kind === 'problems') {
    return owned;
  }
  const { plan } = owned;
  const rewritten = new Set(plan.writes.map(({ path }) => path));
  const writes = [...starting.filter(({ path }) => !rewritten.has(path)), ...plan.writes];
  return {
    kind: 'files',
    plan: {
      changes: [
        ...starting
          .filter(({ path }) => !rewritten.has(path))
          .map(({ path }) => ({ kind: 'add' as const, path, parts: [] })),
        ...plan.changes.map((change) =>
          existing.has(change.path) ? change : { ...change, kind: 'add' as const, parts: [] },
        ),
      ],
      writes,
      removals: plan.removals,
      kept,
    },
  };
}

// Writes the files into the project folder, with their permission bits.
export async function writeProjectFiles(
  projectFolder: string,
  files: readonly ProjectFile[],
  writeFile: (path: string, bytes: Uint8Array, mode: number) => Promise<void>,
): Promise<void> {
  for (const { path, bytes, mode } of files) {
    await writeFile(join(projectFolder, path), bytes, mode);
  }
}

// The first placeholder, such as {{name}}, that a filled-in text still holds,
// or undefined when it holds none.
function leftoverPlaceholder(text: string): string | undefined {
  return /\{\{[^{}]*\}\}/.exec(text)?.[0];
}
