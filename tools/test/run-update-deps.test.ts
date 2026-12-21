import { describe, expect, it } from 'bun:test';

import type { Step } from '../src/bootstrap';
import { markerText } from '../src/marker';
import type { SyncPlaces } from '../src/run-sync';
import { runUpdateDeps, type UpdateDepsEffects } from '../src/run-update-deps';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';

const places: SyncPlaces = {
  repositoryFolder: '/repo',
  ownerFolder: '/owner',
  workingFolder: '/repo',
  bun: '/runtime/bun',
};

const manifest = JSON.stringify({
  description: 'The tooling.',
  requires: [],
  owned: { files: ['tools/bunfig.toml'], folders: ['tools/docs/conventions/shared'] },
  starting: ['tools/package.json', 'tools/bun.lock'],
  merged: {
    json: [{ path: 'tools/package.json', fields: [], objects: ['devDependencies'] }],
    text: [],
  },
});
const packageText = JSON.stringify({
  name: '{{name}}-tooling',
  dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
  devDependencies: { oxlint: '1.0.0' },
});
const lockText = '{ "name": "{{name}}-tooling", "oxlint": "1.0.0" }';

// A project's files when they equal the template's, with its marker.
function projectFiles(folder: string, name: string): [string, string][] {
  return [
    [`${folder}/tools/bunfig.toml`, 'bunfig'],
    [`${folder}/tools/package.json`, packageText.replace('{{name}}', name)],
    [`${folder}/tools/docs/conventions/shared/style.md`, 'style'],
    [`${folder}/.project-template.json`, markerText({ commit: COMMIT, layers: ['tooling'] })],
  ];
}

// A rule of the TypeScript layer, the tooling layer's stale copy of it, and
// this repository's own file, equal to the stale copy.
const staleCopyFiles: readonly (readonly [string, string])[] = [
  [
    '/repo/layers/languages/typescript/sync.json',
    JSON.stringify({
      description: 'TypeScript.',
      requires: [],
      owned: { files: [], folders: ['docs/conventions/shared/typescript'] },
      starting: [],
      merged: { json: [], text: [] },
    }),
  ],
  ['/repo/layers/languages/typescript/docs/conventions/shared/typescript/a.md', 'new'],
  ['/repo/layers/tooling/tools/docs/conventions/shared/typescript/a.md', 'old'],
  ['/repo/tools/docs/conventions/shared/typescript/a.md', 'old'],
];

interface World {
  // The newest version that Bun resolves oxlint to.
  readonly newest: string;
  // Standard output of captured steps, by step name.
  readonly stdout?: Readonly<Record<string, string>>;
  // Whether the owner folder lacks the library cli, so that linking fails.
  readonly withoutLibrary?: boolean;
  // Whether the tooling layer's copy of the TypeScript rules is stale.
  readonly staleCopy?: boolean;
  // Paths that have uncommitted changes, which git status reports when it is
  // asked about them.
  readonly dirty?: readonly string[];
}

function worldOf(world: World) {
  const files = new Map<string, string>([
    ['/repo/layers/tooling/sync.json', manifest],
    ['/repo/layers/tooling/tools/package.json', packageText],
    ['/repo/layers/tooling/tools/bunfig.toml', 'bunfig'],
    ['/repo/layers/tooling/tools/bun.lock', lockText],
    ['/repo/layers/tooling/tools/docs/conventions/shared/style.md', 'style'],
    ...projectFiles('/repo', 'repo'),
    ...projectFiles('/p/proj', 'proj'),
    ...(world.staleCopy === true ? staleCopyFiles : []),
  ]);
  const shown: string[] = [];
  const steps: string[] = [];
  const stdout: Readonly<Record<string, string>> = {
    'git rev-parse': '/repo/.git\n',
    'git log of the layers': `${COMMIT}\n`,
    'git branch --show-current': 'template\n',
    'git for-each-ref': 'refs/heads/main\n',
    'arc projects local': '/p/proj\n',
    ...world.stdout,
  };
  const below = (folder: string) =>
    [...files.keys()]
      .filter((path) => path.startsWith(`${folder}/`))
      .map((path) => path.slice(folder.length + 1))
      .toSorted();
  const effects: UpdateDepsEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    readText: (path) => Promise.resolve(files.get(path)),
    readTemplateFile: (path) => {
      const content = files.get(path);
      return Promise.resolve(
        content === undefined
          ? undefined
          : { bytes: new TextEncoder().encode(content), mode: 0o644 },
      );
    },
    writeFile: (path, bytes) => {
      files.set(path, new TextDecoder().decode(bytes));
      return Promise.resolve();
    },
    writeText: (path, content) => {
      files.set(path, content);
      return Promise.resolve();
    },
    removeFile: () => Promise.resolve(),
    removeFolder: () => Promise.resolve(),
    makeTemporaryFolder: (prefix) => Promise.resolve(`/tmp/${prefix}1`),
    listFiles: (folder) => Promise.resolve(below(folder)),
    pathKind: () => Promise.resolve('missing'),
    // The owner folder holds the library cli, set up, unless the world says
    // otherwise, and no links are made yet.
    link: {
      pathExists: (path) =>
        Promise.resolve(
          path === '/owner' ||
            (['/owner/cli', '/owner/cli/node_modules'].includes(path) &&
              world.withoutLibrary !== true),
        ),
      readLink: () => Promise.resolve(undefined),
      listFolder: () => Promise.resolve(undefined),
      replaceLink: (path, target) => {
        steps.push(`link ${path} -> ${target}`);
        return Promise.resolve();
      },
      removeLink: () => Promise.reject(new Error('no link to remove')),
      removeEmptyFolder: () => Promise.reject(new Error('no folder to remove')),
    },
    withScratchFolder: (use) => use('/scratch'),
    readCommittedFile: (folder, object) =>
      Promise.resolve(
        new TextEncoder().encode(files.get(`${folder}/${object.split(':')[1] ?? ''}`) ?? ''),
      ),
    runStep: (step: Step) => {
      steps.push(`${step.cwd}: ${step.argv.join(' ')}`);
      return Promise.resolve({ status: 0, problem: undefined });
    },
    runStepCaptured: (step: Step) => {
      steps.push(step.argv.join(' '));
      // Bun's resolution writes the newest version into the package.json, and
      // its lockfile writes the stand-in name.
      if (step.name === 'bun update --latest') {
        files.set(
          '/scratch/package.json',
          JSON.stringify({ devDependencies: { oxlint: world.newest } }),
        );
      }
      if (step.name === 'bun install --lockfile-only') {
        files.set(
          '/scratch/bun.lock',
          `{ "name": "template-tooling", "oxlint": "${world.newest}" }`,
        );
      }
      if (step.name === 'git status' && world.dirty !== undefined) {
        return Promise.resolve({
          problem: undefined,
          stdout: step.argv
            .filter((arg) => world.dirty?.includes(arg) === true)
            .map((arg) => ` M ${arg}\n`)
            .join(''),
        });
      }
      return Promise.resolve({ problem: undefined, stdout: stdout[step.name] ?? '' });
    },
  };
  return { files, shown, steps, effects };
}

describe('run-update-deps', () => {
  describe('runUpdateDeps()', () => {
    it('is up to date when no pin has a newer version', async () => {
      const world = worldOf({ newest: '1.0.0' });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(0);
      expect(world.shown).toEqual([
        'out: == template',
        'out:   up to date',
        "out: All the template's pinned dev dependencies are up to date.",
      ]);
    });

    it('reports a newer version for a check, writes nothing and exits 1', async () => {
      const world = worldOf({ newest: '1.1.0' });
      expect(await runUpdateDeps(places, { only: undefined, check: true }, world.effects)).toBe(1);
      expect(world.shown).toEqual([
        'out: == template',
        'out:   oxlint: 1.0.0 → 1.1.0',
        'out: Newer versions are available for 1 template pin.',
      ]);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.steps.join('\n')).not.toContain('git');
    });

    it('refuses to update when the template has uncommitted files', async () => {
      const world = worldOf({
        newest: '1.1.0',
        stdout: { 'git status of the layers': ' M layers/tooling/tools/package.json\n' },
      });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(1);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.shown.at(-1)).toContain('uncommitted or ignored files under layers/');
    });

    it('leaves the template as it is on the main branch', async () => {
      const world = worldOf({
        newest: '1.1.0',
        stdout: { 'git branch --show-current': 'master\n' },
      });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(1);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.steps.join('\n')).not.toContain('git commit');
      expect(world.shown.at(-1)).toContain('on its main branch master');
    });

    it("leaves the template as it is when this repository's sync would meet uncommitted changes", async () => {
      const world = worldOf({
        newest: '1.1.0',
        stdout: { 'git status': ' M tools/bun.lock\n' },
      });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(1);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.steps.join('\n')).not.toContain('git commit');
      expect(world.steps).toContain(
        'git status --porcelain --untracked-files=all --ignored -- tools/package.json .project-template.json tools/bun.lock',
      );
      expect(world.shown.join('\n')).toContain(
        'This repository has uncommitted or ignored changes in the paths that sync writes',
      );
    });

    it("checks this repository's sync against the refreshed layer copies before it commits", async () => {
      const world = worldOf({
        newest: '1.1.0',
        staleCopy: true,
        dirty: ['tools/docs/conventions/shared/typescript/a.md'],
      });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(1);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.steps.join('\n')).not.toContain('git commit');
      expect(world.shown.join('\n')).toContain('uncommitted or ignored changes');
    });

    it('leaves the template as it is when --only names an unknown project', async () => {
      const world = worldOf({ newest: '1.1.0' });
      expect(await runUpdateDeps(places, { only: ['other'], check: false }, world.effects)).toBe(2);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.steps.join('\n')).not.toContain('git commit');
    });

    it('leaves the template as it is and runs no install when linking the libraries fails', async () => {
      const world = worldOf({ newest: '1.1.0', withoutLibrary: true });
      expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(1);
      expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      expect(world.files.get('/repo/layers/tooling/tools/bun.lock')).toBe(lockText);
      expect(world.steps.join('\n')).not.toContain('bun install --lockfile-only');
      expect(world.steps.join('\n')).not.toContain('git commit');
      expect(world.shown.join('\n')).toContain(
        'Could not link the libraries: the library cli is missing in /owner',
      );
    });

    it('writes the package.json and the lockfile with the placeholder, commits them, and syncs', async () => {
      const world = worldOf({ newest: '1.1.0' });
      await runUpdateDeps(places, { only: ['proj'], check: false }, world.effects);
      expect(
        JSON.parse(world.files.get('/repo/layers/tooling/tools/package.json') ?? '')
          .devDependencies,
      ).toEqual({ oxlint: '1.1.0' });
      expect(world.files.get('/repo/layers/tooling/tools/bun.lock')).toBe(
        '{ "name": "{{name}}-tooling", "oxlint": "1.1.0" }',
      );
      expect(world.steps).toContain('link /scratch/.links/mrzli-jslib/cli -> /owner/cli');
      expect(world.steps).toContain(
        'git add -- /repo/layers/tooling/tools/package.json /repo/layers/tooling/tools/bun.lock',
      );
      expect(
        world.steps.some((step) => step.startsWith('git commit --quiet -m Update the template')),
      ).toBe(true);
      // The sync of the projects follows the commit, and syncs this
      // repository too, though --only does not name it.
      expect(world.steps.lastIndexOf('arc projects local')).toBeGreaterThan(
        world.steps.findIndex((step) => step.startsWith('git commit')),
      );
      expect(world.steps).toContain(
        'git status --porcelain --untracked-files=all --ignored -- tools/package.json tools/bun.lock',
      );
      expect(world.steps).toContain('/repo/tools: /runtime/bun install');
    });
  });
});
