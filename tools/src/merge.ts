import { findNodeAtLocation, type Node, type ParseError, parseTree } from 'jsonc-parser';

import { ensureNever, isRecord } from './bootstrap';
import type { JsonSource } from './layers';

// How a project's merged files take the layers' parts and keep the project's
// own: a JSON file takes the fields and object entries that a layer owns, as
// .meta's libs sync does for a library's package.json, and the items that a
// layer adds to a list, and a text file takes the layers' lines in its marked
// block. Pure: it takes the texts of the files.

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
  // of the objects, in the layer's order, then the items added to lists, such
  // as extends[./base.json]; for a text file, the block, or nothing.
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
// and keeps the project's key order. The entries of an owned object stay
// sorted when the project's and the layer's are. earlier lists the fields and
// objects that the layers before this one, in requires order, own in the file:
// a field that the project lacks and the layer's file has no earlier key for
// goes after the last of them in the project, so that the layers' parts keep
// requires order, as tools/checks.json's entries need. A layer that owns no
// field and no object leaves the text as it is, also one with comments.
export function mergeJson(
  templateText: string,
  projectText: string,
  owned: Pick<JsonSource, 'fields' | 'objects'>,
  earlier: readonly string[],
  path: string,
): Merge {
  if (owned.fields.length === 0 && owned.objects.length === 0) {
    return { kind: 'merged', text: projectText, changed: [] };
  }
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
    const keys = mergedEntryKeys(Object.keys(projectEntries), Object.keys(templateEntries));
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
  const ordered = mergedKeys(Object.keys(project), Object.keys(template), earlier);
  const text = `${JSON.stringify(
    Object.fromEntries(ordered.filter((key) => key in merged).map((key) => [key, merged[key]])),
    undefined,
    2,
  )}\n`;
  return { kind: 'merged', text, changed };
}

// Adds the items of the layer's lists named that the project's JSON file at path
// lacks to the end of the project's lists, in the layer's order. The rest of the
// text stays as it is, so the file may hold comments and trailing commas, as
// .oxlintrc.json does. An item that a layer no longer has stays in the project.
export function mergeJsonLists(
  templateText: string,
  projectText: string,
  lists: readonly string[],
  path: string,
): Merge {
  let text = projectText;
  const changed: string[] = [];
  for (const list of lists) {
    const items = listItems(templateText, list)?.items;
    if (items === undefined || !items.every((item) => typeof item === 'string')) {
      return problem(`The layer's ${path} has no ${list} list of texts.`);
    }
    for (const item of items) {
      const own = listItems(text, list);
      if (own === undefined) {
        return problem(
          `${path} must be valid JSON with a list named ${list}, to which the layers add ${item}.`,
        );
      }
      if (own.items.includes(item)) {
        continue;
      }
      text = withItem(text, own.node, JSON.stringify(item));
      if (listItems(text, list)?.items.includes(item) !== true) {
        return problem(`Cannot add ${item} to the list ${list} in ${path}. Add it there by hand.`);
      }
      changed.push(`${list}[${item}]`);
    }
  }
  return { kind: 'merged', text, changed };
}

// A list of a JSON text, with comments and trailing commas allowed: its node and
// its items, or undefined when the text is not valid or has no such list.
function listItems(
  text: string,
  list: string,
): { readonly node: Node; readonly items: readonly unknown[] } | undefined {
  const errors: ParseError[] = [];
  const root = parseTree(text, errors, { allowTrailingComma: true });
  const node = root === undefined ? undefined : findNodeAtLocation(root, [list]);
  return errors.length > 0 || node?.type !== 'array'
    ? undefined
    : { node, items: (node.children ?? []).map(({ value }): unknown => value) };
}

// The text with the item added at the end of the list at node: on a line of its
// own when the last item has one, as a formatter lays a list out, and otherwise
// beside it. jsonc-parser's modify() would break a short list over several lines,
// which oxfmt rejects, and move a comment behind the last item to the new one.
function withItem(text: string, node: Node, item: string): string {
  const last = node.children?.at(-1);
  if (last === undefined) {
    return insert(text, node.offset + 1, item);
  }
  const end = last.offset + last.length;
  const indent = text.slice(text.lastIndexOf('\n', last.offset) + 1, last.offset);
  const lineEnd = text.indexOf('\n', end);
  if (indent.trim() !== '' || lineEnd === -1 || lineEnd > node.offset + node.length) {
    return insert(text, end, `, ${item}`);
  }
  // A comment behind the last item stays on its line.
  const hasComma = /^\s*,/.test(text.slice(end, lineEnd));
  const added = insert(text, lineEnd, `\n${indent}${item}${hasComma ? ',' : ''}`);
  return hasComma ? added : insert(added, end, ',');
}

function insert(text: string, offset: number, part: string): string {
  return `${text.slice(0, offset)}${part}${text.slice(offset)}`;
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

// The keys of an owned object: sorted by code units, as oxfmt sorts a
// package.json's dependencies, when the project's and the template's both are,
// since oxfmt rejects a package.json whose dependencies are not, and otherwise
// as mergedKeys places them.
function mergedEntryKeys(own: readonly string[], template: readonly string[]): string[] {
  return isSorted(own) && isSorted(template)
    ? [...new Set([...own, ...template])].toSorted()
    : mergedKeys(own, template, []);
}

function isSorted(keys: readonly string[]): boolean {
  return keys.toSorted().every((key, index) => key === keys[index]);
}

// The keys of the project, with the template's other keys inserted after the
// template key that comes before them, or when none does, after the last of
// the anchors in the project, or first, so that a project keeps its own order
// and a new key lands where the template has it.
function mergedKeys(
  own: readonly string[],
  template: readonly string[],
  anchors: readonly string[],
): string[] {
  const keys = [...own];
  for (const [index, key] of template.entries()) {
    if (keys.includes(key)) {
      continue;
    }
    const before = template.slice(0, index).findLast((earlier) => keys.includes(earlier));
    const at =
      before === undefined
        ? Math.max(-1, ...anchors.map((anchor) => keys.indexOf(anchor))) + 1
        : keys.indexOf(before) + 1;
    keys.splice(at, 0, key);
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

export const BLOCK_PLACE_KINDS = ['none', 'block', 'problem'] as const;
export type BlockPlaceKind = (typeof BLOCK_PLACE_KINDS)[number];

interface BlockPlaceBase {
  readonly kind: BlockPlaceKind;
}

interface BlockPlaceNone extends BlockPlaceBase {
  readonly kind: 'none';
}

// The block's begin and end lines, by index.
interface BlockPlaceBlock extends BlockPlaceBase {
  readonly kind: 'block';
  readonly begin: number;
  readonly end: number;
}

// Another number of marks, or the end before the begin.
interface BlockPlaceProblem extends BlockPlaceBase {
  readonly kind: 'problem';
  readonly message: string;
}

// Where a text's block is: nowhere, at its lines, or the problem with its
// marks.
type BlockPlace = BlockPlaceNone | BlockPlaceBlock | BlockPlaceProblem;

// Finds the block of a file at path: the lines from the one line that starts
// with the comment and the begin words to the one line after it that is the
// comment and the end words.
function findBlock(lines: readonly string[], comment: string, path: string): BlockPlace {
  const begins = lines.flatMap((line, index) => (isBlockBegin(line, comment) ? [index] : []));
  const ends = lines.flatMap((line, index) => (isBlockEnd(line, comment) ? [index] : []));
  if (begins.length === 0 && ends.length === 0) {
    return { kind: 'none' };
  }
  const [begin] = begins;
  const [end] = ends;
  if (begins.length !== 1 || ends.length !== 1 || begin === undefined || end === undefined) {
    return {
      kind: 'problem',
      message: `${path} must have one line that starts with "${comment} ${blockBegin}" and one "${comment} ${blockEnd}" line, or neither.`,
    };
  }
  if (end < begin) {
    return {
      kind: 'problem',
      message: `${path} has its "${comment} ${blockEnd}" line before its begin line.`,
    };
  }
  return { kind: 'block', begin, end };
}

// Gives a project's text file at path the layers' lines in its block, and
// leaves the lines outside the block. A file without a block gets one at its
// end, after an empty line, and a missing file, projectText undefined, is only
// the block. A file whose block findBlock refuses is a problem.
export function mergeTextBlock(
  projectText: string | undefined,
  comment: string,
  lines: readonly string[],
  path: string,
): Merge {
  const block = textBlock(comment, lines);
  const own = projectText ?? '';
  const ownLines = own.split('\n');
  const place = findBlock(ownLines, comment, path);
  let text: string;
  switch (place.kind) {
    case 'none': {
      const kept = own === '' || own.endsWith('\n') ? own : `${own}\n`;
      text = `${kept === '' ? '' : `${kept}\n`}${block.join('\n')}\n`;
      break;
    }
    case 'problem': {
      return problem(place.message);
    }
    case 'block': {
      text = [...ownLines.slice(0, place.begin), ...block, ...ownLines.slice(place.end + 1)].join(
        '\n',
      );
      break;
    }
    default: {
      return ensureNever(place);
    }
  }
  return text === projectText
    ? { kind: 'merged', text, changed: [] }
    : { kind: 'merged', text, changed: ['block'] };
}
