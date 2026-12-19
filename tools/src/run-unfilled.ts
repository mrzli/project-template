import { join, resolve } from 'node:path';

import { comparePaths } from './files';
import { findFillMarks } from './fill-marks';
import { MARKER_PATH, markerLayers, markerState, OLD_MARKER_PATH } from './marker';
import { readTemplate, type TemplateEffects } from './template';

// bin/dev unfilled <path>: lists the fill marks that the project's starting
// files still hold, as path:line: mark, and exits 1 when there are any. The
// project's marker file names its layers, and each layer's manifest names its
// starting files. The create-project skill runs it to find what is left to
// fill in.

// What unfilled uses of the outside world.
export interface UnfilledEffects extends TemplateEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // Reads a text file, or returns undefined when it is missing.
  readonly readText: (path: string) => Promise<string | undefined>;
}

// Lists the fill marks of the project at path, relative to workingFolder, in
// the starting files of its layers from the template in repositoryFolder.
// Returns the exit code: 1 when a mark is left or the project cannot be read.
export async function runUnfilled(
  repositoryFolder: string,
  workingFolder: string,
  path: string,
  effects: UnfilledEffects,
): Promise<number> {
  const project = resolve(workingFolder, path);
  const state = markerState(
    await effects.readText(join(project, MARKER_PATH)),
    await effects.readText(join(project, OLD_MARKER_PATH)),
  );
  if (state.kind === 'invalid' || state.kind === 'missing') {
    effects.err(
      state.kind === 'invalid'
        ? `${join(project, MARKER_PATH)} is not a valid marker file`
        : `${project} has no ${MARKER_PATH}, so its layers are unknown`,
    );
    return 1;
  }
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    return 1;
  }
  const names = markerLayers(state);
  const unknown = names.filter((name) => !template.layers.has(name));
  if (unknown.length > 0) {
    effects.err(`The project's layers include ${unknown.join(', ')}, which the template lacks`);
    return 1;
  }
  const startingPaths = [
    ...new Set(names.flatMap((name) => template.layers.get(name)?.manifest.starting ?? [])),
  ].toSorted(comparePaths);
  let found = 0;
  for (const startingPath of startingPaths) {
    const text = await effects.readText(join(project, startingPath));
    for (const mark of text === undefined ? [] : findFillMarks(startingPath, text)) {
      effects.out(`${mark.path}:${String(mark.line)}: ${mark.text}`);
      found += 1;
    }
  }
  if (found > 0) {
    effects.err(`${String(found)} fill ${found === 1 ? 'mark is' : 'marks are'} left`);
    return 1;
  }
  effects.out('No fill marks are left.');
  return 0;
}
