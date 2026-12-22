import { readTemplate, type TemplateEffects } from './template';
import {
  checkEveryLayer,
  type TemplateCopyEffects,
  type TemplateCopyPlaces,
} from './template-copy';

// bin/dev verify-layers: runs the verify of a new project of every layer, so
// that the checks of the language, workspace and app layers run too. It is no
// part of bin/dev verify, because those checks need toolchains, network and build
// time. It reads the layers as they are in the checkout, committed or
// not.

// What verify-layers uses of the outside world.
export interface VerifyLayersEffects extends TemplateEffects, TemplateCopyEffects {}

// Checks every layer of the template in this repository. Returns the exit code:
// 0 when the project's verify passed.
export async function runVerifyLayers(
  places: TemplateCopyPlaces,
  effects: VerifyLayersEffects,
): Promise<number> {
  const template = await readTemplate(places.repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    return 1;
  }
  effects.out(`== the layers ${[...template.layers.keys()].join(', ')}`);
  return checkEveryLayer(places, template.layers, effects);
}
