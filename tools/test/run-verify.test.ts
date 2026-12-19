import { describe, expect, it } from 'bun:test';

import type { ProgramEnd, Step } from '../src/bootstrap';
import { markerText } from '../src/marker';
import type { SyncPlaces } from '../src/run-sync';
import { runVerify, type VerifyEffects } from '../src/run-verify';

const places: SyncPlaces = {
  repositoryFolder: '/repo',
  ownerFolder: '/owner',
  workingFolder: '/repo',
  bun: '/runtime/bun',
};

// Fake effects with the given files, where every program succeeds unless ends
// says otherwise by its step's name.
function effectsOf(
  files: Readonly<Record<string, string>>,
  ends: Readonly<Record<string, ProgramEnd>> = {},
) {
  const shown: string[] = [];
  const ran: string[] = [];
  const effects: VerifyEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    readText: (path) => Promise.resolve(files[path]),
    readTemplateFile: (path) => {
      const content = files[path];
      return Promise.resolve(
        content === undefined
          ? undefined
          : { bytes: new TextEncoder().encode(content), mode: 0o644 },
      );
    },
    writeFile: () => Promise.resolve(),
    writeText: () => Promise.resolve(),
    removeFile: () => Promise.resolve(),
    removeFolder: () => Promise.resolve(),
    makeTemporaryFolder: (prefix) => Promise.resolve(`/tmp/${prefix}1`),
    makeLink: () => Promise.resolve(),
    link: {
      pathExists: () => Promise.resolve(false),
      readLink: () => Promise.resolve(undefined),
      listFolder: () => Promise.resolve(undefined),
      replaceLink: () => Promise.resolve(),
      removeLink: () => Promise.resolve(),
      removeEmptyFolder: () => Promise.resolve(),
    },
    pathKind: (path) =>
      Promise.resolve(path === '/repo' || path === '/repo/.git' ? 'folder' : 'missing'),
    listFiles: (folder) =>
      Promise.resolve(
        Object.keys(files)
          .filter((path) => path.startsWith(`${folder}/`))
          .map((path) => path.slice(folder.length + 1)),
      ),
    runStepCaptured: (step) =>
      Promise.resolve({
        problem: undefined,
        stdout:
          step.name === 'git log of the layers'
            ? '0123456789abcdef0123456789abcdef01234567\n'
            : '/repo/.git\n',
      }),
    readCommittedFile: () => Promise.reject(new Error('not committed')),
    runStep: (step: Step) => {
      ran.push(step.name);
      return Promise.resolve(ends[step.name] ?? { status: 0, problem: undefined });
    },
  };
  return { shown, ran, effects };
}

const manifest = JSON.stringify({
  description: 'The tooling.',
  requires: [],
  owned: { files: ['bin/dev'], folders: ['tools/docs/conventions/shared'] },
  starting: ['tools/package.json'],
  merged: { json: [{ path: 'tools/package.json', fields: ['type'], objects: [] }], text: [] },
});
const packageText = '{ "type": "module" }';
const equal = {
  '/repo/layers/tooling/sync.json': manifest,
  '/repo/layers/tooling/bin/dev': 'dev',
  '/repo/layers/tooling/tools/package.json': packageText,
  '/repo/layers/tooling/tools/docs/conventions/shared/typescript/a.md': 'a',
  '/repo/layers/languages/typescript/sync.json': JSON.stringify({
    description: 'TypeScript.',
    requires: [],
    owned: { files: [], folders: ['docs/conventions/shared/typescript'] },
    starting: [],
    merged: { json: [], text: [] },
  }),
  '/repo/layers/languages/typescript/docs/conventions/shared/typescript/a.md': 'a',
  '/repo/bin/dev': 'dev',
  '/repo/tools/package.json': packageText,
  '/repo/tools/checks.json': '{}\n',
  '/repo/tools/docs/conventions/shared/typescript/a.md': 'a',
  '/repo/.project-template.json': markerText({
    commit: '0123456789abcdef0123456789abcdef01234567',
    layers: ['tooling'],
  }),
};

describe('run-verify', () => {
  describe('runVerify()', () => {
    it('checks this repository as a project, runs the steps, then the template in a copy', async () => {
      const world = effectsOf(equal);
      expect(await runVerify(places, world.effects)).toBe(0);
      expect(world.ran).toEqual([
        'git diff --check',
        'git diff --cached --check',
        'format check',
        'lint',
        'type check',
        'tests',
        'git init',
        "the template's verify",
      ]);
      expect(world.shown.filter((line) => line.startsWith('out: =='))).toEqual([
        'out: == sync --check',
        'out: == layer copies',
        'out: == git diff --check',
        'out: == git diff --cached --check',
        'out: == format check',
        'out: == lint',
        'out: == type check',
        'out: == tests',
        'out: == template copy',
      ]);
    });

    it('stops before the steps when an owned copy differs', async () => {
      const world = effectsOf({ ...equal, '/repo/bin/dev': 'changed' });
      expect(await runVerify(places, world.effects)).toBe(1);
      expect(world.ran).toEqual([]);
      expect(world.shown.slice(1)).toEqual([
        'out: == repo',
        'out:   differs bin/dev',
        'out: 1 of 1 project differs from the template.',
        'err: sync --check failed',
      ]);
    });

    it("stops before the steps when the tooling layer's TypeScript rules differ from their source", async () => {
      const world = effectsOf({
        ...equal,
        '/repo/layers/languages/typescript/docs/conventions/shared/typescript/a.md': 'new',
      });
      expect(await runVerify(places, world.effects)).toBe(1);
      expect(world.ran).toEqual([]);
      expect(world.shown.slice(-2)).toEqual([
        'out:   differs layers/tooling/tools/docs/conventions/shared/typescript/a.md',
        'err: A layer copy differs from its source: copy the source folder over it, as tools/docs/conventions/project.md says.',
      ]);
    });

    it('stops when a layer is unsound', async () => {
      const world = effectsOf({ ...equal, '/repo/layers/tooling/stray.md': 'stray' });
      expect(await runVerify(places, world.effects)).toBe(1);
      expect(world.shown).toContain('err: layers/tooling/stray.md is not in its sync.json');
      expect(world.ran).toEqual([]);
    });

    it('stops before the template copy when a step fails, with its status', async () => {
      const world = effectsOf(equal, { lint: { status: 5, problem: 'exit status 5' } });
      expect(await runVerify(places, world.effects)).toBe(5);
      expect(world.ran.at(-1)).toBe('lint');
    });
  });
});
