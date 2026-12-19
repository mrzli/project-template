import { isRecord } from './bootstrap';
import type { JsonSource } from './layers';

// How a project's merged files take the layers' parts and keep the project's
// own: a JSON file takes the fields and object entries that a layer owns, as
// .meta's libs sync does for a library's package.json, and a text file takes
// the layers' lines in its marked block. Pure: it takes the texts of the
// files.

export const MERGE_KINDS = ['merged', 'problem'] as const;
export type MergeKind = (typeof MERGE_KINDS)[number];

export interface MergeBase {
  readonly kind: MergeKind;
}

export interface MergeMerged extends MergeBase {
  readonly kind: 'merged';
  // The project's file after the merge. It is the project's own text when
  // nothing changed, so the formatting it has stays.
  readonly text: string;
  // What changed: for a JSON file, field names, such as type or scripts.test,
  // the fields first, in the order of the layer's sync.json, then the entries
  // of the objects, in the layer's order; for a text file, the block, or
  // nothing.
  readonly changed: readonly string[];
}

export interface MergeProblem extends MergeBase {
  readonly kind: 'problem';
  readonly message: string;
}

export type Merge = MergeMerged | MergeProblem;

type JsonObject = Readonly<Record<string, unknown>>;

// Gives a project's JSON file at path the layer's value for each owned field
// and each entry of each owned object, and leaves the rest. Both texts are
// JSON objects. The result is written with two spaces and a final newline,
// and keeps the project's key order.
export function mergeJson(
  templateText: string,
  projectText: string,
  owned: Pick<JsonSource, 'fields' | 'objects'>,
  path: string,
): Merge {
  const template = parseObject(templateText, `The layer's ${path}`);
  const project = parseObject(projectText, path);
  if (typeof template === 'string') {
    return problem(template);
  }
  if (typeof project === 'string') {
    return problem(project);
  }
  const merged: Record<string, unknown> = { ...project };
  const changed: string[] = [];
  for (const field of owned.fields) {
    if (!Object.hasOwn(template, field)) {
      return problem(`The layer's ${path} has no ${field}.`);
    }
    merged[field] = template[field];
    if (!sameValue(project[field], template[field])) {
      changed.push(field);
    }
  }
  for (const field of owned.objects) {
    const templateEntries = template[field];
    const projectEntries = Object.hasOwn(project, field) ? project[field] : {};
    if (!isRecord(templateEntries)) {
      return problem(`The layer's ${path} has no ${field} object.`);
    }
    if (!isRecord(projectEntries)) {
      return problem(`${field} in ${path} is not an object.`);
    }
    const keys = mergedKeys(Object.keys(projectEntries), Object.keys(templateEntries));
    merged[field] = Object.fromEntries(
      keys.map((key) => [key, key in templateEntries ? templateEntries[key] : projectEntries[key]]),
    );
    for (const key of Object.keys(templateEntries)) {
      if (!sameValue(projectEntries[key], templateEntries[key])) {
        changed.push(`${field}.${key}`);
      }
    }
  }
  if (changed.length === 0) {
    return { kind: 'merged', text: projectText, changed };
  }
  const ordered = mergedKeys(Object.keys(project), Object.keys(template));
  const text = `${JSON.stringify(
    Object.fromEntries(ordered.filter((key) => key in merged).map((key) => [key, merged[key]])),
    undefined,
    2,
  )}\n`;
  return { kind: 'merged', text, changed };
}

function problem(message: string): MergeProblem {
  return { kind: 'problem', message };
}

function parseObject(text: string, name: string): JsonObject | string {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return `${name} is not valid JSON.`;
  }
  return isRecord(json) ? json : `${name} is not a JSON object.`;
}

// The keys of the project, with the template's other keys inserted after the
// template key that comes before them, or first when none does, so that a
// project keeps its own order and a new key lands where the template has it.
function mergedKeys(own: readonly string[], template: readonly string[]): string[] {
  const keys = [...own];
  for (const [index, key] of template.entries()) {
    if (keys.includes(key)) {
      continue;
    }
    const before = template.slice(0, index).findLast((earlier) => keys.includes(earlier));
    keys.splice(before === undefined ? 0 : keys.indexOf(before) + 1, 0, key);
  }
  return keys;
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

// The words that open and close the block after the comment.
const blockBegin = 'project-template begin';
const blockEnd = 'project-template end';

// Whether a line opens a block in the comment syntax that comment starts.
export function isBlockBegin(line: string, comment: string): boolean {
  return line.startsWith(`${comment} ${blockBegin}`);
}

// Whether a line closes a block in the comment syntax that comment starts.
export function isBlockEnd(line: string, comment: string): boolean {
  return line.trimEnd() === `${comment} ${blockEnd}`;
}

// The lines of a text file's block that holds lines, between its marks in
// the comment syntax that comment starts.
export function textBlock(comment: string, lines: readonly string[]): string[] {
  return [
    `${comment} ${blockBegin}: the template's sync overwrites edits from here to the end line`,
    ...lines,
    `${comment} ${blockEnd}`,
  ];
}

// Gives a project's text file at path the layers' lines in its block, and
// leaves the lines outside the block. A file without a block gets one at its
// end, after an empty line, and a missing file, projectText undefined, is only
// the block. A block is the lines from the one line that starts with the
// comment and the begin words to the one line after it that is the comment
// and the end words. A file with another number of marks, or with the end
// before the begin, is a problem.
export function mergeTextBlock(
  projectText: string | undefined,
  comment: string,
  lines: readonly string[],
  path: string,
): Merge {
  const block = textBlock(comment, lines);
  const own = projectText ?? '';
  const ownLines = own.split('\n');
  const begins = ownLines.flatMap((line, index) => (isBlockBegin(line, comment) ? [index] : []));
  const ends = ownLines.flatMap((line, index) => (isBlockEnd(line, comment) ? [index] : []));
  let text: string;
  if (begins.length === 0 && ends.length === 0) {
    const kept = own === '' || own.endsWith('\n') ? own : `${own}\n`;
    text = `${kept === '' ? '' : `${kept}\n`}${block.join('\n')}\n`;
  } else {
    const [begin] = begins;
    const [end] = ends;
    if (begins.length !== 1 || ends.length !== 1 || begin === undefined || end === undefined) {
      return problem(
        `${path} must have one line that starts with "${comment} ${blockBegin}" and one "${comment} ${blockEnd}" line, or neither.`,
      );
    }
    if (end < begin) {
      return problem(`${path} has its "${comment} ${blockEnd}" line before its begin line.`);
    }
    text = [...ownLines.slice(0, begin), ...block, ...ownLines.slice(end + 1)].join('\n');
  }
  return text === projectText
    ? { kind: 'merged', text, changed: [] }
    : { kind: 'merged', text, changed: ['block'] };
}
