import { comparePaths } from './files';
import type { Layers } from './layers';
import { readTemplate, type TemplateEffects } from './template';

// bin/dev layers: lists the template's layers, each with its path, its
// description, the layers it requires and its starting files.

// What layers uses of the outside world.
export interface LayersEffects extends TemplateEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
}

// The lines that list the layers, sorted by path: the path, then the
// description, the requirements and the starting files, indented, each saying
// "none" when it has none.
export function layerListing(layers: Layers): string[] {
  return [...layers.values()]
    .toSorted((left, right) => comparePaths(left.path, right.path))
    .flatMap(({ path, manifest }) => [
      path,
      `  ${manifest.description}`,
      `  requires: ${listOrNone(manifest.requires)}`,
      `  starting files: ${listOrNone(manifest.starting)}`,
    ]);
}

function listOrNone(items: readonly string[]): string {
  return items.length === 0 ? 'none' : items.join(', ');
}

// Prints the layers of the template in repositoryFolder. Returns the exit
// code: 1 when the template cannot be read.
export async function runLayers(repositoryFolder: string, effects: LayersEffects): Promise<number> {
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    return 1;
  }
  layerListing(template.layers).forEach(effects.out);
  return 0;
}
