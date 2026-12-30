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
    json: [{ path: 'tools/package.json', fields: [], objects: ['devDependencies'], lists: [] }],
    text: [],
  },
});
const packageText = JSON.stringify({
  name: '{{name}}-tooling',
  dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
  devDependencies: { oxlint: '1.0.0' },
});
const bunfigText = '[install]\nminimumReleaseAge = 259200\n';
const lockText = '{ "name": "{{name}}-tooling", "oxlint": "1.0.0" }';

// A project's files when they equal the template's, with its marker.
function projectFiles(folder: string, name: string): [string, string][] {
  return [
    [`${folder}/tools/bunfig.toml`, bunfigText],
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

const toolchainPath = '/repo/layers/languages/rust/rust-toolchain.toml';
const toolchainText = '[toolchain]\nchannel = "1.90.0"\n';
const LAYERS_CHECK = '/repo/.scratch/temp/layers-check';

interface World {
  // The newest version that Bun resolves oxlint to.
  readonly newest: string;
  // The newest Rust release, published long before now.
  readonly newestRust?: string;
  // Why the list of Rust releases cannot be fetched.
  readonly offline?: string;
  // The exit status of the verify of the project of every layer.
  readonly layersStatus?: number;
  // Standard output of captured steps, by step name.
  readonly stdout?: Readonly<Record<string, string>>;
  // Whether the owner folder lacks the library cli, so that linking fails.
  readonly withoutLibrary?: boolean;
  // Whether the tooling layer's copy of the TypeScript rules is stale.
  readonly staleCopy?: boolean;
  // Paths that have uncommitted changes, which git status reports when it is
  // asked about them.
  readonly dirty?: readonly string[];
  // Whether the template has the workspace layer, whose package.json pins
  // oxlint too, and vitest in its catalog.
  readonly withWorkspace?: boolean;
}

const workspacePath = '/repo/layers/workspace/package.json';
const workspaceText = JSON.stringify({
  name: '{{name}}',
  catalog: { vitest: '5.0.0' },
  devDependencies: { oxlint: '1.0.0', vitest: 'catalog:' },
});
const workspaceFiles: readonly (readonly [string, string])[] = [
  [
    '/repo/layers/workspace/sync.json',
    JSON.stringify({
      description: 'A workspace.',
      requires: ['tooling'],
      owned: { files: [], folders: [] },
      starting: ['package.json'],
      merged: { json: [], text: [] },
    }),
  ],
  [workspacePath, workspaceText],
];

function worldOf(world: World) {
  const files = new Map<string, string>([
    ['/repo/layers/tooling/sync.json', manifest],
    ['/repo/layers/tooling/tools/package.json', packageText],
    ['/repo/layers/tooling/tools/bunfig.toml', bunfigText],
    ['/repo/layers/tooling/tools/bun.lock', lockText],
    ['/repo/layers/tooling/tools/docs/conventions/shared/style.md', 'style'],
    [
      '/repo/layers/languages/rust/sync.json',
      JSON.stringify({
        description: 'Rust.',
        requires: ['tooling'],
        owned: { files: ['rust-toolchain.toml'], folders: [] },
        starting: [],
        merged: { json: [], text: [] },
      }),
    ],
    [toolchainPath, toolchainText],
    ...projectFiles('/repo', 'repo'),
    ...projectFiles('/p/proj', 'proj'),
    ...(world.staleCopy === true ? staleCopyFiles : []),
    ...(world.withWorkspace === true ? workspaceFiles : []),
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
    makeLink: () => Promise.resolve(),
    now: () => Temporal.Instant.from('2026-01-31T12:00:00Z').epochMilliseconds,
    fetchText: () =>
      Promise.resolve(
        world.offline === undefined
          ? {
              kind: 'text',
              text: `static.rust-lang.org/dist/2026-01-01/channel-rust-${world.newestRust ?? '1.90.0'}.toml\n`,
            }
          : { kind: 'problem', message: world.offline },
      ),
    withScratchFolder: (use) => use('/scratch'),
    readCommittedFile: (folder, object) =>
      Promise.resolve(
        new TextEncoder().encode(files.get(`${folder}/${object.split(':')[1] ?? ''}`) ?? ''),
      ),
    runStep: (step: Step) => {
      steps.push(`${step.cwd}: ${step.argv.join(' ')}`);
      const status = step.name === "the template's verify" ? (world.layersStatus ?? 0) : 0;
      return Promise.resolve({
        status,
        problem: status === 0 ? undefined : `exit status ${String(status)}`,
      });
    },
    runStepCaptured: (step: Step) => {
      steps.push(step.argv.join(' '));
      // Bun's resolution writes the newest version into the package.json, and
      // its lockfile writes the stand-in name.
      if (step.name === 'bun update --latest') {
        files.set(
          '/scratch/package.json',
          JSON.stringify({ devDependencies: { oxlint: world.newest, vitest: '5.1.0' } }),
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
        "out: All the template's pinned versions are up to date.",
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
      expect(world.steps.join('\n')).not.toContain(LAYERS_CHECK);
    });

    describe('several layers', () => {
      it('resolves the versions of every layer once, also in a catalog', async () => {
        const world = worldOf({ newest: '1.1.0', withWorkspace: true });
        expect(await runUpdateDeps(places, { only: undefined, check: true }, world.effects)).toBe(
          1,
        );
        expect(world.shown).toEqual([
          'out: == template',
          'out:   oxlint: 1.0.0 → 1.1.0',
          'out:   vitest: 5.0.0 → 5.1.0',
          'out: Newer versions are available for 2 template pins.',
        ]);
      });

      it('writes each place, after the check of every layer', async () => {
        const world = worldOf({ newest: '1.1.0', withWorkspace: true });
        await runUpdateDeps(places, { only: ['proj'], check: false }, world.effects);
        expect(JSON.parse(world.files.get(workspacePath) ?? '')).toEqual({
          name: '{{name}}',
          catalog: { vitest: '5.1.0' },
          devDependencies: { oxlint: '1.1.0', vitest: 'catalog:' },
        });
        expect(
          JSON.parse(world.files.get('/repo/layers/tooling/tools/package.json') ?? '')
            .devDependencies,
        ).toEqual({ oxlint: '1.1.0' });
        expect(world.steps).toContain(
          `git add -- /repo/layers/tooling/tools/package.json ${workspacePath} /repo/layers/tooling/tools/bun.lock`,
        );
        const verify = world.steps.findIndex((step) => step.startsWith(LAYERS_CHECK));
        expect(verify).toBeGreaterThan(-1);
        expect(world.steps.findIndex((step) => step.startsWith('git commit'))).toBeGreaterThan(
          verify,
        );
      });

      it('leaves every place as it is when the check of every layer fails', async () => {
        const world = worldOf({ newest: '1.1.0', withWorkspace: true, layersStatus: 1 });
        expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(
          1,
        );
        expect(world.files.get(workspacePath)).toBe(workspaceText);
        expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      });

      it('refuses layers that pin two versions of one package', async () => {
        const world = worldOf({ newest: '1.1.0', withWorkspace: true });
        world.files.set(workspacePath, workspaceText.replace('"1.0.0"', '"0.9.0"'));
        expect(await runUpdateDeps(places, { only: undefined, check: true }, world.effects)).toBe(
          1,
        );
        expect(world.shown).toEqual([
          'err: The layers pin different versions of oxlint: 1.0.0 in layers/tooling/tools/package.json (devDependencies), 0.9.0 in layers/workspace/package.json (devDependencies)',
        ]);
      });
    });

    describe('the Rust version', () => {
      it('is reported by a check like the other pins, which changes nothing', async () => {
        const world = worldOf({ newest: '1.1.0', newestRust: '1.91.0' });
        expect(await runUpdateDeps(places, { only: undefined, check: true }, world.effects)).toBe(
          1,
        );
        expect(world.shown).toEqual([
          'out: == template',
          'out:   oxlint: 1.0.0 → 1.1.0',
          'out:   Rust: 1.90.0 → 1.91.0',
          'out: Newer versions are available for 2 template pins.',
        ]);
        expect(world.files.get(toolchainPath)).toBe(toolchainText);
        expect(world.steps.join('\n')).not.toContain('git');
      });

      it('passes the check of every layer before it is written and committed', async () => {
        const world = worldOf({ newest: '1.0.0', newestRust: '1.91.0' });
        await runUpdateDeps(places, { only: ['proj'], check: false }, world.effects);
        const newToolchain = '[toolchain]\nchannel = "1.91.0"\n';
        expect(world.files.get(`${LAYERS_CHECK}/owner/project/rust-toolchain.toml`)).toBe(
          newToolchain,
        );
        expect(world.files.get(toolchainPath)).toBe(newToolchain);
        expect(world.shown).toContain('out: Updated 1 template pin.');
        const verify = world.steps.findIndex((step) => step.startsWith(LAYERS_CHECK));
        const commit = world.steps.findIndex((step) => step.startsWith('git commit'));
        expect(verify).toBeGreaterThan(-1);
        expect(commit).toBeGreaterThan(verify);
        expect(world.steps[commit]).toBe(
          `git commit --quiet -m Update the template's pinned versions\n\nRust: 1.90.0 → 1.91.0 -- ${toolchainPath}`,
        );
        expect(world.steps.join('\n')).not.toContain('bun install --lockfile-only');
      });

      it('is checked together with the new packages and their lockfile', async () => {
        const world = worldOf({ newest: '1.1.0', newestRust: '1.91.0' });
        await runUpdateDeps(places, { only: ['proj'], check: false }, world.effects);
        expect(world.files.get(`${LAYERS_CHECK}/owner/project/tools/bun.lock`)).toBe(
          '{ "name": "project-tooling", "oxlint": "1.1.0" }',
        );
        expect(world.steps.find((step) => step.startsWith('git add'))).toBe(
          `git add -- /repo/layers/tooling/tools/package.json ${toolchainPath} /repo/layers/tooling/tools/bun.lock`,
        );
      });

      it('leaves every pin as it is and commits nothing when the check of every layer fails', async () => {
        const world = worldOf({ newest: '1.1.0', newestRust: '1.91.0', layersStatus: 101 });
        expect(await runUpdateDeps(places, { only: undefined, check: false }, world.effects)).toBe(
          1,
        );
        expect(world.files.get(toolchainPath)).toBe(toolchainText);
        expect(world.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
        expect(world.files.get('/repo/layers/tooling/tools/bun.lock')).toBe(lockText);
        expect(world.steps.join('\n')).not.toContain('git commit');
        expect(world.shown.join('\n')).not.toContain('Updated');
        expect(world.shown.at(-1)).toBe(
          'err: The check of every layer failed with the new versions, so no pin was changed and nothing was committed.',
        );
      });

      it('stops the update when the releases cannot be fetched or read', async () => {
        const offline = worldOf({ newest: '1.1.0', offline: 'no network' });
        expect(
          await runUpdateDeps(places, { only: undefined, check: false }, offline.effects),
        ).toBe(1);
        expect(offline.shown).toEqual([
          'err: Could not resolve the newest Rust version: no network',
        ]);
        expect(offline.files.get('/repo/layers/tooling/tools/package.json')).toBe(packageText);
      });
    });
  });
});
