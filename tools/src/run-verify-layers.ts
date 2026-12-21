import { readTemplate, type TemplateEffects } from './template';
import { checkEveryLayer, type TemplateCopyEffects } from './template-copy';

// bin/dev verify-layers: runs the verify of a new project of every layer, so
// that the checks of the language layers run too. It is no part of bin/dev
// verify, because the languages' checks need their toolchains, network and
// build time. It reads the layers as they are in the checkout, committed or
// not.

// What verify-layers uses of the outside world.
export interface VerifyLayersEffects extends TemplateEffects, TemplateCopyEffects {}

// Checks every layer of the template in repositoryFolder. ownerFolder holds the
// libraries. Returns the exit code: 0 when the project's verify passed.
export async function runVerifyLayers(
  repositoryFolder: string,
  ownerFolder: string,
  effects: VerifyLayersEffects,
): Promise<number> {
  const template = await readTemplate(repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    return 1;
  }
  effects.out(`== the layers ${[...template.layers.keys()].join(', ')}`);
  return checkEveryLayer(repositoryFolder, ownerFolder, template.layers, effects);
}
