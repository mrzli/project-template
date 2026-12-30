import { comparePaths, equalBytes, normalMode, type TemplateFile } from './files';
import type { LayerSet } from './layers';
import { mergeJson, mergeJsonLists, mergeTextBlock } from './merge';

// The comparison of a project's copies with what its layers give it: what a
// sync must write or remove to make the project's owned files and owned
// folders equal the layers', and its merged files hold the layers' parts.
// Pure: run-sync.ts reads and writes the files. Files are compared as bytes
// and permission bits.

export const CHANGE_KINDS = ['add', 'update', 'remove'] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

// A file that differs, for the report.
export interface OwnedChange {
  readonly kind: ChangeKind;
  // The file's path relative to the project.
  readonly path: string;
  // What differs inside the file, when only parts of it are the layers', such
  // as the fields of package.json or a text file's block.
  readonly parts: readonly string[];
}

// A file to write in a project.
export interface OwnedWrite {
  readonly path: string;
  readonly bytes: Uint8Array;
  readonly mode: number;
}

// What makes a set of files equal to another, sorted by path.
export interface FilesPlan {
  // Every file that differs, by path.
  readonly changes: readonly OwnedChange[];
  // The files to write, which are the added and updated ones.
  readonly writes: readonly OwnedWrite[];
  // The files to remove, by path.
  readonly removals: readonly string[];
}

// What makes the project's copies equal to the layers'.
export interface OwnedPlan extends FilesPlan {
  // The merged JSON files that change, such as a package.json, whose lockfile
  // then needs an update.
  readonly changedJson: readonly string[];
}

export const OWNED_PLAN_KINDS = ['plan', 'problems'] as const;
export type OwnedPlanKind = (typeof OWNED_PLAN_KINDS)[number];

export interface OwnedPlanOutcomeBase {
  readonly kind: OwnedPlanKind;
}

export interface OwnedPlanOutcomePlan extends OwnedPlanOutcomeBase {
  readonly kind: 'plan';
  readonly plan: OwnedPlan;
}

export interface OwnedPlanOutcomeProblems extends OwnedPlanOutcomeBase {
  readonly kind: 'problems';
  // The problems, as lines to show. There is at least one.
  readonly problems: readonly string[];
}

export type OwnedPlanOutcome = OwnedPlanOutcomePlan | OwnedPlanOutcomeProblems;

// The changes that make the files present equal to the wanted ones, by path:
// a wanted file that is missing is added, one whose bytes or permission bits
// differ is updated, and a present file that is not wanted is removed. A file
// whose bytes are equal and whose mode differs reports the part mode.
export function planFileCopies(
  wanted: ReadonlyMap<string, TemplateFile>,
  present: ReadonlyMap<string, TemplateFile>,
): FilesPlan {
  const changes: OwnedChange[] = [];
  const writes: OwnedWrite[] = [];
  for (const [path, file] of wanted) {
    const found = present.get(path);
    if (found === undefined) {
      changes.push({ kind: 'add', path, parts: [] });
      writes.push({ path, ...file });
    } else if (
      !equalBytes(found.bytes, file.bytes) ||
      normalMode(found.mode) !== normalMode(file.mode)
    ) {
      const parts = equalBytes(found.bytes, file.bytes) ? ['mode'] : [];
      changes.push({ kind: 'update', path, parts });
      writes.push({ path, ...file });
    }
  }
  const removals = [...present.keys()].filter((path) => !wanted.has(path));
  changes.push(...removals.map((path): OwnedChange => ({ kind: 'remove', path, parts: [] })));
  return sortedPlan({ changes, writes, removals });
}

// A merged file after the merge, or why it cannot be merged.
type MergedFile = { readonly change: OwnedChange; readonly write: OwnedWrite } | string;

// The changes that make the project's copies equal to what the layer set gives
// it, or the problems: a merged file that cannot be merged, and a merged file
// that is a starting file and is missing, since sync never makes a starting
// file. project holds the project's files at the owned paths, below
// the owned folders, and at the merged paths.
export function planOwnedCopies(
  set: LayerSet,
  project: ReadonlyMap<string, TemplateFile>,
): OwnedPlanOutcome {
  const ownedPresent = new Map(
    [...project].filter(([path]) => set.owned.has(path) || isBelow(path, set.folders)),
  );
  const files = planFileCopies(set.owned, ownedPresent);
  const merged: (MergedFile | undefined)[] = [
    ...set.json.map((target): MergedFile | undefined => {
      const found = project.get(target.path);
      if (found === undefined && set.starting.has(target.path)) {
        return `${target.path} is missing`;
      }
      const own = found === undefined ? undefined : new TextDecoder().decode(found.bytes);
      let text = own ?? '{}\n';
      const changed: string[] = [];
      const earlier: string[] = [];
      for (const source of target.sources) {
        const result = mergeJson(source.text, text, source, earlier, target.path);
        if (result.kind === 'problem') {
          return result.message;
        }
        const listed = mergeJsonLists(source.text, result.text, source.lists, target.path);
        if (listed.kind === 'problem') {
          return listed.message;
        }
        ({ text } = listed);
        changed.push(...result.changed, ...listed.changed);
        earlier.push(...source.fields, ...source.objects);
      }
      return mergedChange(target.path, own, text, changed, found?.mode ?? target.mode);
    }),
    ...set.text.map((target): MergedFile | undefined => {
      const found = project.get(target.path);
      if (found === undefined && set.starting.has(target.path)) {
        return `${target.path} is missing`;
      }
      const own = found === undefined ? undefined : new TextDecoder().decode(found.bytes);
      const result = mergeTextBlock(own, target.comment, target.lines, target.path);
      return result.kind === 'problem'
        ? result.message
        : mergedChange(target.path, own, result.text, result.changed, found?.mode ?? target.mode);
    }),
  ];
  const problems = merged.filter((file) => typeof file === 'string');
  if (problems.length > 0) {
    return { kind: 'problems', problems };
  }
  const changedFiles = merged.filter((file) => typeof file === 'object');
  const jsonPaths = new Set(set.json.map(({ path }) => path));
  const plan = sortedPlan({
    changes: [...files.changes, ...changedFiles.map(({ change }) => change)],
    writes: [...files.writes, ...changedFiles.map(({ write }) => write)],
    removals: files.removals,
  });
  return {
    kind: 'plan',
    plan: {
      ...plan,
      changedJson: changedFiles
        .map(({ change }) => change.path)
        .filter((path) => jsonPaths.has(path))
        .toSorted(comparePaths),
    },
  };
}

// Whether a path sits below one of the folders.
function isBelow(path: string, folders: readonly string[]): boolean {
  return folders.some((folder) => path.startsWith(`${folder}/`));
}

// The change and the write of a merged file at path whose text was own, or
// undefined when it was missing, and is text after the merge, or nothing when
// it did not change.
function mergedChange(
  path: string,
  own: string | undefined,
  text: string,
  parts: readonly string[],
  mode: number,
): MergedFile | undefined {
  if (own === text) {
    return undefined;
  }
  return {
    change: { kind: own === undefined ? 'add' : 'update', path, parts },
    write: { path, bytes: new TextEncoder().encode(text), mode },
  };
}

function sortedPlan(plan: FilesPlan): FilesPlan {
  return {
    changes: plan.changes.toSorted((left, right) => comparePaths(left.path, right.path)),
    writes: plan.writes.toSorted((left, right) => comparePaths(left.path, right.path)),
    removals: plan.removals.toSorted(comparePaths),
  };
}
