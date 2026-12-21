import { ensureNever, isRecord } from './bootstrap';
import { parseCommit } from './template-commit';

// The marker file: which template commit a project was set up or last synced
// from, and which layers it has. Only create, add and sync write it. A project from
// before the layers has the old marker, which named no layers: its next sync
// replaces it with the new one, listing only the tooling layer. Pure.

// The marker file, relative to a project.
export const MARKER_PATH = '.project-template.json';

// The marker file from before the layers, relative to a project.
export const OLD_MARKER_PATH = 'tools/project-tooling.json';

// The layers of a project whose marker names none: the old marker's, and a
// project's that was moved onto the template by hand and has no marker yet.
export const UNNAMED_LAYERS: readonly string[] = ['tooling'];

// What the marker records.
export interface Marker {
  readonly commit: string;
  readonly layers: readonly string[];
}

// The text of the marker file. The layers are on one line, as Oxfmt writes a
// list that fits its line width, because a project's own format check may cover
// the file.
export function markerText({ commit, layers }: Marker): string {
  const layerList = layers.map((layer) => JSON.stringify(layer)).join(', ');
  return `{\n  "commit": ${JSON.stringify(commit)},\n  "layers": [${layerList}]\n}\n`;
}

// The marker that a marker file's text records, or undefined when the text is
// not a JSON object with a full commit hash and a list of layer names.
export function readMarker(text: string): Marker | undefined {
  const parsed = parseObject(text);
  if (parsed === undefined) {
    return undefined;
  }
  const { commit, layers } = parsed;
  const parsedCommit = typeof commit === 'string' ? parseCommit(commit) : undefined;
  return parsedCommit !== undefined &&
    Array.isArray(layers) &&
    layers.every((layer) => typeof layer === 'string' && layer !== '')
    ? { commit: parsedCommit, layers }
    : undefined;
}

function parseObject(text: string): Readonly<Record<string, unknown>> | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export const MARKER_STATE_KINDS = ['marker', 'old', 'missing', 'invalid'] as const;
export type MarkerStateKind = (typeof MARKER_STATE_KINDS)[number];

export interface MarkerStateBase {
  readonly kind: MarkerStateKind;
}

// A valid marker file.
export interface MarkerStateMarker extends MarkerStateBase {
  readonly kind: 'marker';
  readonly marker: Marker;
  // Whether the old marker file is there too.
  readonly old: boolean;
}

// Only the old marker file, valid or not.
export interface MarkerStateOld extends MarkerStateBase {
  readonly kind: 'old';
}

// No marker file.
export interface MarkerStateMissing extends MarkerStateBase {
  readonly kind: 'missing';
}

// A marker file that is not valid, so names no layers.
export interface MarkerStateInvalid extends MarkerStateBase {
  readonly kind: 'invalid';
}

// What a project's marker files say.
export type MarkerState =
  | MarkerStateMarker
  | MarkerStateOld
  | MarkerStateMissing
  | MarkerStateInvalid;

// What a project's marker files say, given their texts, or undefined for a
// file that is missing.
export function markerState(text: string | undefined, oldText: string | undefined): MarkerState {
  if (text === undefined) {
    return oldText === undefined ? { kind: 'missing' } : { kind: 'old' };
  }
  const marker = readMarker(text);
  return marker === undefined
    ? { kind: 'invalid' }
    : { kind: 'marker', marker, old: oldText !== undefined };
}

// What a project's marker files say, when it is not an invalid marker.
export type ValidMarkerState = MarkerStateMarker | MarkerStateOld | MarkerStateMissing;

// The layers that a project has by its marker.
export function markerLayers(state: ValidMarkerState): readonly string[] {
  switch (state.kind) {
    case 'marker': {
      return state.marker.layers;
    }
    case 'old':
    case 'missing': {
      return UNNAMED_LAYERS;
    }
    default: {
      return ensureNever(state);
    }
  }
}

// What a sync changes in a project's marker files.
export interface MarkerUpdate {
  // Whether the marker file is written, and whether it was there.
  readonly write: 'none' | 'add' | 'update';
  // Whether the old marker file is removed.
  readonly removeOld: boolean;
}

// What a sync to commit changes in the marker files, or for a check, with
// commit undefined, what it would change apart from moving the commit, which a
// check does not know. A marker only behind the commit is no difference to a
// check.
export function markerUpdate(state: ValidMarkerState, commit: string | undefined): MarkerUpdate {
  switch (state.kind) {
    case 'marker': {
      const behind = commit !== undefined && state.marker.commit !== commit;
      return { write: behind ? 'update' : 'none', removeOld: state.old };
    }
    case 'old': {
      return { write: 'add', removeOld: true };
    }
    case 'missing': {
      return { write: 'add', removeOld: false };
    }
    default: {
      return ensureNever(state);
    }
  }
}
