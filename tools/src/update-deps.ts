import { isRecord } from './bootstrap';
import { packagePins, type Versions } from './layer-versions';

// The policy of bin/dev update-deps: how the layers' pinned versions, which
// layer-versions.ts reads and writes, are resolved, what changed, the lockfile
// and how that is reported. Pure: run-update-deps.ts resolves the versions with
// Bun and reads and writes the files.

export interface UpdateDepsArgs {
  // The project folder names to sync after the template's pins moved, or
  // undefined for all of them.
  readonly only: readonly string[] | undefined;
  // Whether to only report the newer versions.
  readonly check: boolean;
}

// The text of a package.json that holds the registry versions as dev
// dependencies, which Bun resolves to the newest versions its release age
// allows, or undefined when there are none to resolve.
export function resolutionManifest(versions: Versions): string | undefined {
  if (Object.keys(versions).length === 0) {
    return undefined;
  }
  return `${JSON.stringify({ name: 'resolve', private: true, devDependencies: versions }, undefined, 2)}\n`;
}

// A pin that moved.
export interface PinChange {
  readonly name: string;
  readonly from: string;
  readonly to: string;
}

export const RESOLVED_KINDS = ['changes', 'problem'] as const;
export type ResolvedKind = (typeof RESOLVED_KINDS)[number];

export interface ResolvedBase {
  readonly kind: ResolvedKind;
}

export interface ResolvedChanges extends ResolvedBase {
  readonly kind: 'changes';
  readonly changes: readonly PinChange[];
}

export interface ResolvedProblem extends ResolvedBase {
  readonly kind: 'problem';
  readonly message: string;
}

export type Resolved = ResolvedChanges | ResolvedProblem;

// The changes that the resolved package.json text makes to the registry
// versions that were sent. The text must still name each of them.
export function pinChanges(sent: Versions, resolvedText: string): Resolved {
  const pins = packagePins(resolvedText, 'The resolved package.json');
  if (typeof pins === 'string') {
    return { kind: 'problem', message: pins };
  }
  const resolved = new Map(pins.map(({ name, version }) => [name, version]));
  const changes: PinChange[] = [];
  for (const [name, from] of Object.entries(sent)) {
    const to = resolved.get(name);
    if (to === undefined) {
      return { kind: 'problem', message: `Bun did not resolve ${name}.` };
    }
    if (to !== from) {
      changes.push({ name, from, to });
    }
  }
  return { kind: 'changes', changes };
}

// The new version of each package that moved, by name.
export function changedVersions(changes: readonly PinChange[]): Versions {
  return Object.fromEntries(changes.map(({ name, to }) => [name, to]));
}

// The placeholder in the template's starting files for the project's name.
const namePlaceholder = '{{name}}';

// The project name that stands in for the placeholder while Bun resolves the
// template's lockfile.
const stand = 'template';

// The text with the name placeholder replaced by the stand-in name, so that
// Bun can read it.
export function fillName(text: string): string {
  return text.replaceAll(namePlaceholder, stand);
}

export const UNFILLED_KINDS = ['text', 'problem'] as const;
export type UnfilledKind = (typeof UNFILLED_KINDS)[number];

export interface UnfilledBase {
  readonly kind: UnfilledKind;
}

export interface UnfilledText extends UnfilledBase {
  readonly kind: 'text';
  readonly text: string;
}

export interface UnfilledProblem extends UnfilledBase {
  readonly kind: 'problem';
  readonly message: string;
}

export type Unfilled = UnfilledText | UnfilledProblem;

// The lockfile text that Bun wrote for the stand-in name, with the placeholder
// back in the one place where the workspace's name is, which is the package's
// name with the suffix after the placeholder in the template's package.json.
export function unfillName(lockText: string, workspaceName: string): Unfilled {
  const written = `"name": "${fillName(workspaceName)}"`;
  const parts = lockText.split(written);
  if (parts.length !== 2) {
    return {
      kind: 'problem',
      message: `The lockfile has ${String(parts.length - 1)} places with ${written}, not one.`,
    };
  }
  return { kind: 'text', text: parts.join(`"name": "${workspaceName}"`) };
}

// The text of a package.json's name, or undefined when it has none.
export function packageName(text: string): string | undefined {
  try {
    const json: unknown = JSON.parse(text);
    return isRecord(json) && typeof json['name'] === 'string' ? json['name'] : undefined;
  } catch {
    return undefined;
  }
}

// The line that reports one pin: name: old → new.
export function changeLine(change: PinChange): string {
  return `  ${change.name}: ${change.from} → ${change.to}`;
}

// The lines that report the template: its changes, or that it is up to date.
// A check shows nothing when it is up to date.
export function depsReportLines(changes: readonly PinChange[], check: boolean): string[] {
  if (changes.length === 0) {
    return check ? [] : ['== template', '  up to date'];
  }
  return ['== template', ...changes.map(changeLine)];
}

// The commit message of the template's update.
export function depsCommitMessage(changes: readonly PinChange[]): string {
  return [
    "Update the template's pinned versions",
    '',
    ...changes.map((change) => changeLine(change).trim()),
  ].join('\n');
}

// The line that sums up a check of the template's pins, or an update of them.
export function depsSummaryLine(changed: number, check: boolean): string {
  if (changed === 0) {
    return "All the template's pinned versions are up to date.";
  }
  const pins = changed === 1 ? 'pin' : 'pins';
  return check
    ? `Newer versions are available for ${changed} template ${pins}.`
    : `Updated ${changed} template ${pins}.`;
}
