import { LAYER_COPIES, layerCopiesPlan } from './layer-copies';
import { runSync, type SyncEffects, type SyncPlaces } from './run-sync';
import { changeLines } from './sync';
import { readTemplate } from './template';
import { checkTemplateCopy, type TemplateCopyEffects } from './template-copy';
import { runSteps, type StepEffects, verifySteps } from './verify';

// bin/dev verify in this repository: sync --check on itself, which is a
// project of the template, the check that each layer's copy of another
// layer's folder equals its source, then the steps that the template's verify
// runs, then the template's verify in a copy of the base and tooling layers.

// What verify uses of the outside world.
export interface VerifyEffects extends StepEffects, SyncEffects, TemplateCopyEffects {}

// Runs the checks in order, and stops at the first that fails. Returns the
// exit code: 0 when all passed.
export async function runVerify(places: SyncPlaces, effects: VerifyEffects): Promise<number> {
  effects.out('== sync --check');
  const check = await runSync(
    places,
    { paths: [places.repositoryFolder], only: undefined, check: true },
    effects,
  );
  if (check !== 0) {
    effects.err('sync --check failed');
    return check;
  }
  const template = await readTemplate(places.repositoryFolder, effects);
  if (template.kind === 'problems') {
    template.problems.forEach(effects.err);
    effects.err('template copy failed');
    return 1;
  }
  effects.out('== layer copies');
  const copies = layerCopiesPlan(template.layers, LAYER_COPIES);
  if (copies.changes.length > 0) {
    changeLines(copies.changes, true).forEach(effects.out);
    effects.err(
      'A layer copy differs from its source: copy the source folder over it, as tools/docs/conventions/project.md says.',
    );
    return 1;
  }
  const status = await runSteps(verifySteps(places.repositoryFolder, places.bun), effects);
  if (status !== 0) {
    return status;
  }
  effects.out('== template copy');
  return checkTemplateCopy(places.repositoryFolder, places.ownerFolder, template.layers, effects);
}
