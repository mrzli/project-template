// Copied from mrzli/project-template by its sync. Edit it there.
// The checks that the project's layers give it, as data in tools/checks.json.
// Each layer with checks owns its entry, by the layer's path, such as
// languages/rust, and the template's sync keeps the entries current, in
// requires order. An entry is a list of steps: a name, a folder relative to
// the project's root, the command's words, the program first, and optionally
// "prepares": true for a step that the others need, such as one that installs
// packages. verify runs them after the checks that it holds itself. The tooling
// layer's entry holds its lint of tools/, whose flags belong with the owned
// .oxlintrc.json, so a sync must bring both together. Pure: verify reads the
// file.

import { isAbsolute, join, normalize } from 'node:path';

import { isRecord, type Step } from './bootstrap';

// The file of the layers' checks, relative to the project's root.
export const CHECKS_FILE = 'tools/checks.json';

// A step of the layers' checks.
export interface CheckStep extends Step {
  // Whether the other steps need this one: it runs before them and alone, after
  // any earlier one that prepares. The steps that prepare nothing depend on no
  // other step of the file, so a verify may run them side by side.
  readonly prepares: boolean;
}

export const CHECKS_READ_KINDS = ['steps', 'problems'] as const;
export type ChecksReadKind = (typeof CHECKS_READ_KINDS)[number];

export interface ChecksReadBase {
  readonly kind: ChecksReadKind;
}

export interface ChecksReadSteps extends ChecksReadBase {
  readonly kind: 'steps';
  // The steps of every entry: those that prepare, then the others, each in the
  // file's order.
  readonly steps: readonly CheckStep[];
}

export interface ChecksReadProblems extends ChecksReadBase {
  readonly kind: 'problems';
  // The problems, as lines to show. There is at least one.
  readonly problems: readonly string[];
}

// The layers' checks as steps, or every problem with the file.
export type ChecksRead = ChecksReadSteps | ChecksReadProblems;

// The fields of a step in the file.
const stepFields: readonly string[] = ['name', 'folder', 'command', 'prepares'];

// The steps of the layers' checks in text, the content of tools/checks.json,
// or undefined when it is missing, for the project at projectFolder: each
// entry's steps in the file's order, but those that prepare before all others,
// each named after its entry and its name, such as "languages/rust: tests",
// and run in its folder. A missing file, or one that is not an object of lists
// of steps, is a problem. A step has a name, a folder inside the project, a
// command of at least the program, optionally prepares, and no other field.
export function readChecks(text: string | undefined, projectFolder: string): ChecksRead {
  if (text === undefined) {
    return problems([`${CHECKS_FILE} is missing. The template's sync makes it.`]);
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return problems([`${CHECKS_FILE} is not valid JSON.`]);
  }
  if (!isRecord(json)) {
    return problems([`${CHECKS_FILE} is not a JSON object.`]);
  }
  const steps: CheckStep[] = [];
  const found: string[] = [];
  for (const [entry, value] of Object.entries(json)) {
    if (!Array.isArray(value)) {
      found.push(`${CHECKS_FILE}: ${entry} is not a list of steps.`);
      continue;
    }
    for (const [index, item] of (value as readonly unknown[]).entries()) {
      const step = readStep(item, projectFolder, entry);
      if (typeof step === 'string') {
        found.push(`${CHECKS_FILE}: step ${index + 1} of ${entry} ${step}.`);
      } else {
        steps.push(step);
      }
    }
  }
  if (found.length > 0) {
    return problems(found);
  }
  const preparing = steps.filter(({ prepares }) => prepares);
  const others = steps.filter(({ prepares }) => !prepares);
  return { kind: 'steps', steps: [...preparing, ...others] };
}

function problems(lines: readonly string[]): ChecksReadProblems {
  return { kind: 'problems', problems: lines };
}

// A step of the entry from its value in the file, or what is wrong with it.
function readStep(value: unknown, projectFolder: string, entry: string): CheckStep | string {
  if (!isRecord(value)) {
    return 'is not an object';
  }
  const unknown = Object.keys(value).filter((field) => !stepFields.includes(field));
  if (unknown.length > 0) {
    return `has unknown fields: ${unknown.join(', ')}`;
  }
  const { name, folder, command, prepares } = value;
  if (typeof name !== 'string' || name.trim() === '') {
    return 'has no name text';
  }
  if (typeof folder !== 'string' || !isInside(folder)) {
    return 'has no folder relative to the project, inside it';
  }
  if (!isCommand(command)) {
    return 'has no command: a list of texts, the program first';
  }
  if (prepares !== undefined && typeof prepares !== 'boolean') {
    return 'has a prepares that is not true or false';
  }
  return {
    name: `${entry}: ${name}`,
    cwd: join(projectFolder, folder),
    argv: command,
    prepares: prepares === true,
  };
}

// Whether a path is relative and stays inside the folder it is relative to.
function isInside(path: string): boolean {
  const normal = normalize(path);
  return !isAbsolute(path) && normal !== '..' && !normal.startsWith('../');
}

function isCommand(value: unknown): value is readonly [string, ...string[]] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((word) => typeof word === 'string') &&
    value[0] !== ''
  );
}
