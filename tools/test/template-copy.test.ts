import { describe, expect, it } from 'bun:test';

import type { ProgramEnd, Step } from '../src/bootstrap';
import type { Layers } from '../src/layers';
import { checkEveryLayer, checkTemplateCopy, type TemplateCopyEffects } from '../src/template-copy';
import { fileOf, layerOf, layersOf, textOf } from './layer-fixture';

const places = { repositoryFolder: '/repo', ownerFolder: '/owner', bun: '/runtime/bun' } as const;
const base = '/repo/.scratch/temp/template-check';
const project = `${base}/owner/project`;

// The base and tooling layers of a project with tooling, and a layer the copy leaves out.
function layersWith(readme: string): Layers {
  const tooling = layerOf(
    'tooling',
    { requires: ['base'], owned: { files: ['bin/dev'], folders: [] } },
    {},
  );
  return layersOf(
    layerOf('base', { starting: ['README.md'] }, { 'README.md': readme }),
    { ...tooling, files: new Map([['bin/dev', fileOf('dev', 0o755)]]) },
    layerOf('other', { owned: { files: ['other'], folders: [] } }, { other: 'other' }),
  );
}

// Fake effects that record what they did.
function effectsOf(ends: Readonly<Record<string, ProgramEnd>> = {}) {
  const done: string[] = [];
  const shown: string[] = [];
  const files = new Map<string, string>();
  const effects: TemplateCopyEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    writeFile: (path, bytes, mode) => {
      done.push(`write ${path} ${mode.toString(8)}: ${textOf(bytes)}`);
      files.set(path, textOf(bytes));
      return Promise.resolve();
    },
    removeFolder: (path) => {
      done.push(`remove ${path}`);
      return Promise.resolve();
    },
    makeLink: (path, target) => {
      done.push(`link ${path} ${target}`);
      return Promise.resolve();
    },
    readText: (path) => Promise.resolve(files.get(path)),
    // Every library is there, set up, and no links are made yet.
    link: {
      pathExists: (path) => Promise.resolve(!path.includes('/.links/')),
      readLink: () => Promise.resolve(undefined),
      listFolder: () => Promise.resolve(undefined),
      replaceLink: (path, target) => {
        done.push(`link ${path} ${target}`);
        return Promise.resolve();
      },
      removeLink: () => Promise.reject(new Error('no link to remove')),
      removeEmptyFolder: () => Promise.reject(new Error('no folder to remove')),
    },
    runStepCaptured: (step: Step) =>
      Promise.resolve({ problem: undefined, stdout: `${step.cwd}/.git\n` }),
    runStep: (step: Step) => {
      done.push(`run ${step.cwd}: ${step.argv.join(' ')}`);
      return Promise.resolve(ends[step.name] ?? { status: 0, problem: undefined });
    },
  };
  return { done, shown, effects };
}

describe('template-copy', () => {
  describe('checkTemplateCopy()', () => {
    it('makes a project of the base and tooling layers beside a link to the owner folder and runs its verify', async () => {
      const world = effectsOf();
      const layers = layersWith('# {{name}} of {{owner}}: {{description}}\n');
      expect(await checkTemplateCopy(places, layers, world.effects)).toBe(0);
      expect(world.done).toEqual([
        `remove ${base}`,
        `link ${base}/mrzli-jslib /owner`,
        `write ${project}/README.md 644: # project of owner: The template's check project.\n`,
        `write ${project}/bin/dev 755: dev`,
        `run ${project}: git init --quiet`,
        `run ${project}: ${project}/bin/dev verify`,
      ]);
    });

    it("returns the status of the copy's failed verify", async () => {
      const world = effectsOf({ "the template's verify": { status: 4, problem: 'exit status 4' } });
      expect(await checkTemplateCopy(places, layersWith('x'), world.effects)).toBe(4);
      expect(world.shown.at(-1)).toBe("err: the template's verify failed: exit status 4");
    });

    it('fails, and touches nothing, on layers that create would refuse', async () => {
      const world = effectsOf();
      expect(await checkTemplateCopy(places, layersWith('{{other}}'), world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        'err: The starting file README.md has an unknown placeholder: {{other}}',
      ]);
    });
  });

  describe('checkEveryLayer()', () => {
    const everyBase = '/repo/.scratch/temp/layers-check';
    const everyProject = `${everyBase}/owner/project`;

    it('makes a project of every layer in a folder of its own, runs its verify and removes it', async () => {
      const world = effectsOf();
      expect(await checkEveryLayer(places, layersWith('x'), world.effects)).toBe(0);
      expect(world.done).toEqual([
        `remove ${everyBase}`,
        `link ${everyBase}/mrzli-jslib /owner`,
        `write ${everyProject}/README.md 644: x`,
        `write ${everyProject}/bin/dev 755: dev`,
        `write ${everyProject}/other 644: other`,
        `run ${everyProject}: git init --quiet`,
        `run ${everyProject}: ${everyProject}/bin/dev verify`,
        `remove ${everyBase}`,
      ]);
    });

    it('installs the packages at the root of a project that has them before its verify', async () => {
      const world = effectsOf();
      const manifest = JSON.stringify({ dependencies: { text: 'link:.links/mrzli-jslib/text' } });
      const layers = new Map([
        ...layersWith('x'),
        ...layersOf(
          layerOf('workspace', { starting: ['package.json'] }, { 'package.json': manifest }),
        ),
      ]);
      expect(await checkEveryLayer(places, layers, world.effects)).toBe(0);
      expect(world.done.slice(-5)).toEqual([
        `run ${everyProject}: git init --quiet`,
        `link ${everyProject}/.links/mrzli-jslib/text ${everyBase}/mrzli-jslib/text`,
        `run ${everyProject}: /runtime/bun install`,
        `run ${everyProject}: ${everyProject}/bin/dev verify`,
        `remove ${everyBase}`,
      ]);
    });

    it("removes the project and returns the status when the project's verify fails", async () => {
      const world = effectsOf({ "the template's verify": { status: 4, problem: 'exit status 4' } });
      expect(await checkEveryLayer(places, layersWith('x'), world.effects)).toBe(4);
      expect(world.done.at(-1)).toBe(`remove ${everyBase}`);
    });

    it('removes the project when a step throws', async () => {
      const world = effectsOf();
      const effects: TemplateCopyEffects = {
        ...world.effects,
        runStep: () => Promise.reject(new Error('no terminal')),
      };
      const call = checkEveryLayer(places, layersWith('x'), effects);
      await expect(call).rejects.toThrow(new Error('no terminal'));
      expect(world.done.at(-1)).toBe(`remove ${everyBase}`);
    });
  });
});
