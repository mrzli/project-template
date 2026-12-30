import { describe, expect, it } from 'bun:test';

import type { ProgramEnd, Step } from '../src/bootstrap';
import type { PathKind } from '../src/effects';
import { markerText } from '../src/marker';
import { runSync, type SyncEffects, type SyncPlaces } from '../src/run-sync';
import type { SyncArgs } from '../src/sync';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const OLD = 'fedcba9876543210fedcba9876543210fedcba98';

const places: SyncPlaces = {
  repositoryFolder: '/repo',
  ownerFolder: '/owner',
  workingFolder: '/work',
  bun: '/runtime/bun',
};

const manifest = JSON.stringify({
  description: 'The tooling.',
  requires: [],
  owned: { files: ['bin/dev'], folders: ['tools/docs/conventions/shared', 'tools/src/bootstrap'] },
  starting: ['tools/package.json', 'tools/src/run-dev.ts'],
  merged: {
    json: [
      { path: 'tools/package.json', fields: ['type'], objects: ['devDependencies'], lists: [] },
    ],
    text: [],
  },
});

// The marker of a project with the tooling layer at a commit.
function markerAt(commit: string): string {
  return markerText({ commit, layers: ['tooling'] });
}
const templatePackage =
  '{ "name": "{{name}}-tooling", "type": "module", "devDependencies": { "oxlint": "2.0.0" } }';
const ownPackage = JSON.stringify({
  name: 'proj-tooling',
  type: 'module',
  dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
  devDependencies: { oxlint: '2.0.0', own: '1.0.0' },
});

// The files of the template, which every run reads.
const SOURCE_FILES: Readonly<Record<string, string>> = {
  '/repo/layers/tooling/sync.json': manifest,
  '/repo/layers/tooling/bin/dev': 'dev',
  '/repo/layers/tooling/tools/package.json': templatePackage,
  '/repo/layers/tooling/tools/src/run-dev.ts': 'run',
  '/repo/layers/tooling/tools/src/bootstrap/index.ts': 'index',
  '/repo/layers/tooling/tools/docs/conventions/shared/typescript/code-style.md': 'style',
  '/repo/layers/languages/typescript/sync.json': JSON.stringify({
    description: 'TypeScript.',
    requires: [],
    owned: { files: [], folders: ['docs/conventions/shared/typescript'] },
    starting: [],
    merged: { json: [], text: [] },
  }),
  '/repo/layers/languages/typescript/docs/conventions/shared/typescript/code-style.md': 'style',
};

// A project that equals the template, with the marker of an old commit.
const SYNCED: Readonly<Record<string, string>> = {
  '/p/proj/bin/dev': 'dev',
  '/p/proj/tools/package.json': ownPackage,
  '/p/proj/tools/src/run-dev.ts': 'own program',
  '/p/proj/tools/src/bootstrap/index.ts': 'index',
  '/p/proj/tools/docs/conventions/shared/typescript/code-style.md': 'style',
  '/p/proj/.project-template.json': markerAt(OLD),
};

interface World {
  readonly files?: Readonly<Record<string, string>>;
  readonly kinds?: Readonly<Record<string, PathKind>>;
  // The standard output of captured steps, by step name.
  readonly stdout?: Readonly<Record<string, string>>;
  // Names of steps that fail, captured or not.
  readonly failing?: readonly string[];
  // A path whose writing throws.
  readonly throwing?: string;
  // Whether the owner folder lacks the library cli, so that linking fails.
  readonly withoutLibrary?: boolean;
  // The files committed on the main branch of /p/proj, by path relative to
  // it, when they differ from its checkout's.
  readonly committed?: Readonly<Record<string, string>>;
  // What the steps print once a commit has been made, over what they printed.
  readonly afterCommit?: Readonly<Record<string, string>>;
  // Paths that have uncommitted changes, which git status reports when it is
  // asked about them.
  readonly dirty?: readonly string[];
}

// Where the worktree of the project proj is.
const WORKTREE = '/tmp/sync-proj-1/proj';

function worldOf(world: World = {}) {
  const files = new Map(Object.entries(world.files ?? { ...SOURCE_FILES, ...SYNCED }));
  const shown: string[] = [];
  const steps: string[] = [];
  const stdout: Record<string, string> = {
    'git rev-parse': '/repo/.git\n',
    'arc projects local': '/p/proj\n/p/plain\n/repo\n',
    'git log of the layers': `${COMMIT}\n`,
    'git branch --show-current': 'template\n',
    'git for-each-ref': 'refs/heads/main\n',
    ...world.stdout,
  };
  const kinds: Readonly<Record<string, PathKind>> = {
    '/p/proj': 'folder',
    '/p/proj/.git': 'folder',
    '/p/plain': 'folder',
    '/p/plain/.git': 'folder',
    ...world.kinds,
  };
  const failing = world.failing ?? [];
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  const below = (folder: string) =>
    [...files.keys()].filter((path) => path.startsWith(`${folder}/`));
  // The files committed on a project's main branch, by path relative to it:
  // those of its checkout, unless the world says otherwise.
  const committedOf = (folder: string) =>
    new Map(
      folder === '/p/proj' && world.committed !== undefined
        ? Object.entries(world.committed)
        : below(folder).map((path) => [path.slice(folder.length + 1), files.get(path) ?? '']),
    );
  const write = (path: string, content: string) => {
    if (path === world.throwing) {
      return Promise.reject(new Error(`could not write ${path}`));
    }
    files.set(path, content);
    return Promise.resolve();
  };
  const effects: SyncEffects = {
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
    writeFile: (path, bytes) => write(path, text(bytes)),
    writeText: write,
    removeFile: (path) => {
      files.delete(path);
      return Promise.resolve();
    },
    // Keeps the files here, so that the tests can read what was written.
    removeFolder: (path) => {
      steps.push(`remove ${path}`);
      return Promise.resolve();
    },
    makeTemporaryFolder: (prefix) => Promise.resolve(`/tmp/${prefix}1`),
    readCommittedFile: (folder, object) => {
      steps.push(`${folder}: git show ${object}`);
      const content = committedOf(folder).get(object.slice(object.indexOf(':') + 1));
      return content === undefined
        ? Promise.reject(new Error(`no ${object}`))
        : Promise.resolve(new TextEncoder().encode(content));
    },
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
    listFiles: (folder) =>
      Promise.resolve(
        below(folder)
          .map((path) => path.slice(folder.length + 1))
          .toSorted(),
      ),
    pathKind: (path) => Promise.resolve(kinds[path] ?? 'missing'),
    runStepCaptured: (step: Step) => {
      steps.push(`${step.cwd}: ${step.argv.join(' ')}`);
      const problem = failing.includes(step.name) ? `${step.name} failed` : undefined;
      // A new worktree holds the files of the project's checkout.
      if (step.name === 'git commit') {
        Object.assign(stdout, world.afterCommit);
      }
      if (step.name === 'git worktree add' && problem === undefined) {
        const worktree = step.argv.at(-2) ?? '';
        for (const path of below(step.cwd)) {
          files.set(`${worktree}${path.slice(step.cwd.length)}`, files.get(path) ?? '');
        }
      }
      const tree = [...committedOf(step.cwd).keys()]
        .map((path) => `100644 blob 0123abcd\t${path}\0`)
        .join('');
      return Promise.resolve({
        problem,
        stdout:
          step.name === 'git ls-tree'
            ? tree
            : step.name === 'git status' && world.dirty !== undefined
              ? step.argv
                  .filter((arg) => world.dirty?.includes(arg) === true)
                  .map((arg) => ` M ${arg}\n`)
                  .join('')
              : (stdout[step.name] ?? ''),
      });
    },
    runStep: (step: Step): Promise<ProgramEnd> => {
      steps.push(`${step.cwd}: ${step.argv.join(' ')}`);
      return Promise.resolve(
        failing.includes(step.name)
          ? { status: 1, problem: 'exit status 1' }
          : { status: 0, problem: undefined },
      );
    },
  };
  // The files below a folder, by path relative to it.
  const filesOf = (folder: string) =>
    Object.fromEntries(below(folder).map((path) => [path.slice(folder.length), files.get(path)]));
  return { files, filesOf, shown, steps, effects };
}

const sync: SyncArgs = { paths: [], only: undefined, check: false };
const check: SyncArgs = { ...sync, check: true };

// A project whose checkout drifted from the template in every way.
const DRIFTED: Readonly<Record<string, string>> = {
  ...SOURCE_FILES,
  ...SYNCED,
  '/p/proj/bin/dev': 'changed',
  '/p/proj/tools/src/bootstrap/extra.ts': 'extra',
  '/p/proj/tools/docs/conventions/shared/typescript/code-style.md': 'old style',
  '/p/proj/tools/package.json': JSON.stringify({
    name: 'proj-tooling',
    type: 'module',
    dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
    devDependencies: { oxlint: '1.0.0', own: '1.0.0' },
  }),
};

// This repository's files when they equal SYNCED's.
const SELF: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(SYNCED).map(([path, content]) => [path.replace('/p/proj', '/repo'), content]),
);

describe('run-sync', () => {
  describe('runSync() with --check', () => {
    it('finds nothing when the project equals the template, and a marker behind is no difference', async () => {
      const world = worldOf();
      expect(await runSync(places, check, world.effects)).toBe(0);
      expect(world.shown).toEqual(['out: The project matches the template.']);
    });

    it('reports the differences, writes nothing and runs only reading steps', async () => {
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...SYNCED,
          '/p/proj/bin/dev': 'changed',
          '/p/proj/tools/src/bootstrap/extra.ts': 'extra',
          '/p/proj/tools/package.json': JSON.stringify({ name: 'proj-tooling', type: 'commonjs' }),
        },
      });
      const before = new Map(world.files);
      expect(await runSync(places, check, world.effects)).toBe(1);
      expect(world.files).toEqual(before);
      expect(world.shown).toEqual([
        'out: == proj',
        'out:   differs bin/dev',
        'out:   differs tools/package.json (type, devDependencies.oxlint)',
        'out:   extra tools/src/bootstrap/extra.ts',
        'out: 1 of 1 project differs from the template.',
      ]);
      expect(world.steps).toEqual([
        '/repo: git rev-parse --path-format=absolute --git-common-dir',
        '/work: arc projects local',
        '/repo: git log -1 --format=%H -- layers/',
        '/p/proj: git for-each-ref --format=%(refname) refs/heads/main refs/heads/master refs/heads/sync-project-template-0123456',
        '/p/proj: git ls-tree -r -z --full-tree refs/heads/main',
        '/p/proj: git show refs/heads/main:.project-template.json',
        '/p/proj: git show refs/heads/main:bin/dev',
        '/p/proj: git show refs/heads/main:tools/docs/conventions/shared/typescript/code-style.md',
        '/p/proj: git show refs/heads/main:tools/package.json',
        '/p/proj: git show refs/heads/main:tools/src/bootstrap/extra.ts',
        '/p/proj: git show refs/heads/main:tools/src/bootstrap/index.ts',
      ]);
    });

    it("checks another project's main branch, as a sync would, not its checkout", async () => {
      const committed = Object.fromEntries(
        Object.entries(SYNCED).map(([path, content]) => [path.slice('/p/proj/'.length), content]),
      );
      const drifted = worldOf({ files: DRIFTED, committed });
      expect(await runSync(places, check, drifted.effects)).toBe(0);
      const behind = worldOf({ committed: { ...committed, 'bin/dev': 'old' } });
      expect(await runSync(places, check, behind.effects)).toBe(1);
      expect(behind.shown).toContain('out:   differs bin/dev');
    });

    it('fails a check of a project that a sync would refuse', async () => {
      for (const refs of [
        'refs/heads/main\nrefs/heads/master\n',
        'refs/heads/main\nrefs/heads/sync-project-template-0123456\n',
      ]) {
        const world = worldOf({ stdout: { 'git for-each-ref': refs } });
        expect(await runSync(places, check, world.effects)).toBe(1);
        expect(world.shown[0]).toBe('err: Failed in 1 of 1 project:');
      }
    });

    it('reports a missing marker as a difference', async () => {
      const { ['/p/proj/.project-template.json']: _marker, ...without } = SYNCED;
      const world = worldOf({
        files: { ...SOURCE_FILES, ...without },
        stdout: { 'arc projects local': '/p/proj\n' },
        kinds: {},
      });
      // arc lists only folders with a marker, so give the folder as a path.
      expect(await runSync(places, { ...check, paths: ['/p/proj'] }, world.effects)).toBe(1);
      expect(world.shown).toContain('out:   missing .project-template.json');
    });

    it('reports a file of an owned folder that differs', async () => {
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...SYNCED,
          '/p/proj/tools/docs/conventions/shared/typescript/code-style.md': 'old style',
        },
      });
      expect(await runSync(places, check, world.effects)).toBe(1);
      expect(world.shown).toContain(
        'out:   differs tools/docs/conventions/shared/typescript/code-style.md',
      );
    });

    it('does not require the template to be committed', async () => {
      const world = worldOf({ stdout: { 'git status of the layers': '?? layers/x\n' } });
      expect(await runSync(places, check, world.effects)).toBe(0);
    });
  });

  describe('runSync() on another project', () => {
    it("syncs in a new worktree on a new branch from the main branch, and leaves the project's checkout as it is", async () => {
      const world = worldOf({ files: DRIFTED });
      const checkout = world.filesOf('/p/proj');
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.filesOf('/p/proj')).toEqual(checkout);
      const synced = world.filesOf(WORKTREE);
      expect(synced['/bin/dev']).toBe('dev');
      expect(synced['/tools/src/bootstrap/extra.ts']).toBeUndefined();
      expect(synced['/tools/docs/conventions/shared/typescript/code-style.md']).toBe('style');
      expect(synced['/tools/src/run-dev.ts']).toBe('own program');
      expect(synced['/.project-template.json']).toBe(markerAt(COMMIT));
      expect(JSON.parse(synced['/tools/package.json'] ?? '').devDependencies).toEqual({
        oxlint: '2.0.0',
        own: '1.0.0',
      });
      const touched =
        'bin/dev tools/docs/conventions/shared/typescript/code-style.md tools/package.json tools/src/bootstrap/extra.ts .project-template.json tools/bun.lock';
      expect(
        world.steps.filter((step) => !step.startsWith('/repo') && !step.startsWith('/work')),
      ).toEqual([
        '/p/proj: git for-each-ref --format=%(refname) refs/heads/main refs/heads/master refs/heads/sync-project-template-0123456',
        `/p/proj: git worktree add --quiet --detach ${WORKTREE} refs/heads/main`,
        `${WORKTREE}: git switch --quiet -c sync-project-template-0123456`,
        `link ${WORKTREE}/tools/.links/mrzli-jslib/cli -> /owner/cli`,
        `${WORKTREE}/tools: /runtime/bun install`,
        `${WORKTREE}: ${WORKTREE}/bin/dev verify`,
        `${WORKTREE}: git add --all -- ${touched}`,
        `${WORKTREE}: git commit --quiet -m Sync with project-template at 0123456\n\nupdated bin/dev\nupdated tools/docs/conventions/shared/typescript/code-style.md\nupdated tools/package.json (devDependencies.oxlint)\nremoved tools/src/bootstrap/extra.ts\nupdated .project-template.json (records 0123456) -- ${touched}`,
        `/p/proj: git worktree remove --force ${WORKTREE}`,
        'remove /tmp/sync-proj-1',
      ]);
      expect(world.shown.slice(-2)).toEqual([
        'out:   committed on the new branch sync-project-template-0123456',
        'out: Synced 1 of 1 project with the template.',
      ]);
    });

    it("syncs from the main branch, whatever the project's checkout holds", async () => {
      const world = worldOf({
        files: { ...SOURCE_FILES, ...SYNCED, '/p/proj/tools/src/run-dev.ts': 'work in progress' },
        stdout: { 'git status': ' M tools/src/run-dev.ts\n' },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.steps.join('\n')).not.toContain('/p/proj: git status');
      expect(world.files.get('/p/proj/tools/src/run-dev.ts')).toBe('work in progress');
    });

    it('removes the worktree and makes no branch when the main branch is up to date', async () => {
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...SYNCED,
          '/p/proj/.project-template.json': markerAt(COMMIT),
        },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.shown).toEqual([
        'out: == proj',
        'out:   up to date',
        'out: The project matches the template.',
      ]);
      expect(world.steps.join('\n')).not.toContain('git switch');
      expect(world.steps.slice(-2)).toEqual([
        `/p/proj: git worktree remove --force ${WORKTREE}`,
        'remove /tmp/sync-proj-1',
      ]);
    });

    it('refuses when the sync branch exists already, before making a worktree', async () => {
      const world = worldOf({
        files: DRIFTED,
        stdout: {
          'git for-each-ref': 'refs/heads/main\nrefs/heads/sync-project-template-0123456\n',
        },
      });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain(
        'proj: The branch sync-project-template-0123456 exists already.',
      );
      expect(world.steps.join('\n')).not.toContain('git worktree');
    });

    it('refuses a project with neither a main nor a master branch', async () => {
      const world = worldOf({ files: DRIFTED, stdout: { 'git for-each-ref': '' } });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain('proj: It has neither a main nor a master branch');
      expect(world.steps.join('\n')).not.toContain('git worktree');
    });

    it('refuses a project with both a main and a master branch', async () => {
      const world = worldOf({
        files: DRIFTED,
        stdout: { 'git for-each-ref': 'refs/heads/main\nrefs/heads/master\n' },
      });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain('proj: It has both a main and a master branch');
      expect(world.steps.join('\n')).not.toContain('git worktree');
    });

    it('starts from master when it is the main branch', async () => {
      const world = worldOf({
        files: DRIFTED,
        stdout: { 'git for-each-ref': 'refs/heads/master\n' },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.steps).toContain(
        `/p/proj: git worktree add --quiet --detach ${WORKTREE} refs/heads/master`,
      );
    });

    it('reports the branch when removing the worktree throws after the commit', async () => {
      const world = worldOf({ files: DRIFTED });
      const effects: SyncEffects = {
        ...world.effects,
        removeFolder: () => Promise.reject(new Error('busy')),
      };
      expect(await runSync(places, sync, effects)).toBe(1);
      expect(world.shown).toContain(
        `err:   proj: Committed on the new branch sync-project-template-0123456, but could not remove the worktree ${WORKTREE}: busy`,
      );
    });

    it('removes the temporary folder when the worktree cannot be made', async () => {
      const world = worldOf({ files: DRIFTED, failing: ['git worktree add'] });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.steps.at(-1)).toBe('remove /tmp/sync-proj-1');
      expect(world.shown.join('\n')).toContain('proj: git worktree add failed');
    });

    for (const [name, message] of [
      ["the project's bin/dev verify", 'verify failed: exit status 1'],
      ['bun install', 'bun install failed: exit status 1'],
      ['git add', 'git add failed: git add failed'],
      ['git commit', 'git commit failed: git commit failed'],
    ] as const) {
      it(`keeps the worktree with the synced files and reports it when ${name} fails`, async () => {
        const world = worldOf({ files: DRIFTED, failing: [name] });
        expect(await runSync(places, sync, world.effects)).toBe(1);
        expect(world.files.get(`${WORKTREE}/bin/dev`)).toBe('dev');
        expect(world.files.get('/p/proj/bin/dev')).toBe('changed');
        expect(world.steps.join('\n')).not.toContain('git worktree remove');
        expect(world.shown).toContain(
          `err:   proj: ${message}. The synced files stay uncommitted in the worktree ${WORKTREE}, on the branch sync-project-template-0123456. Clearing the temporary folder loses its files; git worktree prune in /p/proj then removes the stale worktree entry.`,
        );
      });
    }

    it('keeps the worktree and runs neither bun install nor verify when linking the libraries fails', async () => {
      const world = worldOf({ files: DRIFTED, withoutLibrary: true });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.files.get(`${WORKTREE}/bin/dev`)).toBe('dev');
      expect(world.steps.join('\n')).not.toContain('git worktree remove');
      expect(world.steps.join('\n')).not.toContain('install');
      expect(world.steps.join('\n')).not.toContain('bin/dev verify');
      expect(world.shown).toContain(
        `err:   proj: could not link the libraries: the library cli is missing in /owner. The synced files stay uncommitted in the worktree ${WORKTREE}, on the branch sync-project-template-0123456. Clearing the temporary folder loses its files; git worktree prune in /p/proj then removes the stale worktree entry.`,
      );
    });

    it('runs no verify when bun install fails', async () => {
      const world = worldOf({ files: DRIFTED, failing: ['bun install'] });
      await runSync(places, sync, world.effects);
      expect(world.steps.join('\n')).not.toContain('bin/dev verify');
    });

    it('reports an exception midway through the writes, keeps the worktree, and goes on', async () => {
      const world = worldOf({
        files: {
          ...DRIFTED,
          '/p/other/bin/dev': 'changed',
          '/p/other/tools/package.json': ownPackage,
          '/p/other/.project-template.json': markerAt(OLD),
        },
        stdout: { 'arc projects local': '/p/proj\n/p/other\n' },
        throwing: `${WORKTREE}/tools/package.json`,
      });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.files.get(`${WORKTREE}/bin/dev`)).toBe('dev');
      expect(world.steps).not.toContain(`/p/proj: git worktree remove --force ${WORKTREE}`);
      expect(world.shown).toContain(
        `err:   proj: could not write ${WORKTREE}/tools/package.json. The worktree ${WORKTREE} stays as it is, on the branch sync-project-template-0123456. Clearing the temporary folder loses its files; git worktree prune in /p/proj then removes the stale worktree entry.`,
      );
      expect(world.steps).toContain(
        '/p/other: git worktree remove --force /tmp/sync-other-1/other',
      );
    });

    it('refuses when the template has uncommitted or ignored files', async () => {
      const world = worldOf({
        files: DRIFTED,
        stdout: { 'git status of the layers': '!! layers/x\n' },
      });
      expect(await runSync(places, sync, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain('uncommitted or ignored files under layers/');
      expect(world.steps.join('\n')).not.toContain('git worktree');
    });

    it('records the commit in a marker that is only behind, with no other change', async () => {
      const world = worldOf();
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.files.get(`${WORKTREE}/.project-template.json`)).toBe(markerAt(COMMIT));
      expect(world.steps.join('\n')).not.toContain('bun install');
    });

    it('writes a first marker in a project given by path, though arc does not list it', async () => {
      const { ['/p/proj/.project-template.json']: _marker, ...without } = SYNCED;
      const world = worldOf({ files: { ...SOURCE_FILES, ...without } });
      expect(await runSync(places, { ...sync, paths: ['/p/proj'] }, world.effects)).toBe(0);
      expect(world.files.get(`${WORKTREE}/.project-template.json`)).toBe(markerAt(COMMIT));
      expect(world.shown).toContain('out:   added .project-template.json (records 0123456)');
    });
  });

  describe('runSync() on this repository', () => {
    const self = {
      stdout: { 'git rev-parse': '/main/.git\n' },
      kinds: { '/main': 'folder', '/main/.git': 'folder' },
    } as const;

    it('syncs the running checkout on its current branch, with no new branch or worktree', async () => {
      const world = worldOf({
        ...self,
        files: { ...SOURCE_FILES, ...SELF, '/repo/bin/dev': 'changed' },
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(0);
      expect(world.files.get('/repo/bin/dev')).toBe('dev');
      expect(world.steps.join('\n')).not.toContain('git switch');
      expect(world.steps.join('\n')).not.toContain('git worktree');
      expect(world.steps).toContain(
        '/repo: git status --porcelain --untracked-files=all --ignored -- bin/dev .project-template.json',
      );
      expect(world.steps.join('\n')).toContain('/repo: git commit --quiet -m');
      expect(world.shown).toContain('out:   committed on the current branch');
    });

    // A rule of the TypeScript layer, and the tooling layer's stale copy of it.
    const TYPESCRIPT: Readonly<Record<string, string>> = {
      '/repo/layers/languages/typescript/docs/conventions/shared/typescript/a.md': 'new',
      '/repo/layers/tooling/tools/docs/conventions/shared/typescript/a.md': 'old',
      '/repo/tools/docs/conventions/shared/typescript/a.md': 'old',
    };
    const COPY = '/repo/layers/tooling/tools/docs/conventions/shared/typescript/a.md';

    it('refreshes the layers copies from their sources and commits them before it syncs', async () => {
      const world = worldOf({ ...self, files: { ...SOURCE_FILES, ...SELF, ...TYPESCRIPT } });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(0);
      expect(world.files.get(COPY)).toBe('new');
      expect(world.files.get('/repo/tools/docs/conventions/shared/typescript/a.md')).toBe('new');
      expect(world.shown).toContain('out: == layer copies');
      const commits = world.steps.filter((step) => step.startsWith('/repo: git commit'));
      expect(commits).toHaveLength(2);
      expect(commits[0]).toContain("Refresh the layers' copies");
      expect(commits[1]).toContain('Sync with project-template');
    });

    it('leaves no refresh commit when the sync that follows would be refused', async () => {
      const world = worldOf({
        ...self,
        files: { ...SOURCE_FILES, ...SELF, ...TYPESCRIPT },
        dirty: ['.project-template.json'],
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain('uncommitted or ignored changes');
      expect(world.files.get(COPY)).toBe('old');
      expect(world.steps.filter((step) => step.includes('git commit'))).toEqual([]);
    });

    it("checks the sync's dirty paths against the refreshed layers, not the stale ones", async () => {
      const world = worldOf({
        ...self,
        files: { ...SOURCE_FILES, ...SELF, ...TYPESCRIPT },
        dirty: ['tools/docs/conventions/shared/typescript/a.md'],
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(1);
      expect(world.shown.join('\n')).toContain('uncommitted or ignored changes');
      expect(world.files.get(COPY)).toBe('old');
      expect(world.steps.filter((step) => step.includes('git commit'))).toEqual([]);
    });

    it('reads the template commit again after the refresh commit', async () => {
      const later = 'abcdef0123456789abcdef0123456789abcdef01';
      const world = worldOf({
        ...self,
        files: { ...SOURCE_FILES, ...SELF, ...TYPESCRIPT },
        afterCommit: { 'git log of the layers': `${later}\n` },
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(0);
      expect(world.files.get('/repo/.project-template.json')).toBe(markerAt(later));
    });

    it('refuses to sync other projects while a layer copy differs, in a sync and in a check', async () => {
      const files = { ...SOURCE_FILES, ...SYNCED, ...TYPESCRIPT };
      for (const args of [sync, check]) {
        const world = worldOf({ files });
        expect(await runSync(places, { ...args, paths: ['/p/proj'] }, world.effects)).toBe(1);
        expect(world.shown.join('\n')).toContain('Run bin/dev sync . first');
        expect(world.shown).toContain(`err:   differs ${COPY.slice('/repo/'.length)}`);
        expect(world.files.get(COPY)).toBe('old');
        expect(world.steps.filter((step) => step.includes('git worktree'))).toEqual([]);
        expect(world.steps.filter((step) => step.includes('git commit'))).toEqual([]);
      }
    });

    it('writes no refresh in a check, and refuses one on the main branch', async () => {
      const files = { ...SOURCE_FILES, ...SELF, ...TYPESCRIPT };
      const checked = worldOf({ ...self, files });
      expect(await runSync(places, { ...check, paths: ['/main'] }, checked.effects)).toBe(1);
      expect(checked.shown).toContain(`err:   differs ${COPY.slice('/repo/'.length)}`);
      expect(checked.files.get(COPY)).toBe('old');
      const main = worldOf({
        files,
        stdout: { ...self.stdout, 'git branch --show-current': 'main\n' },
        kinds: self.kinds,
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, main.effects)).toBe(1);
      expect(main.files.get(COPY)).toBe('old');
    });

    it('refuses to commit on the main branch', async () => {
      for (const branch of ['main', 'master']) {
        const world = worldOf({
          files: { ...SOURCE_FILES, ...SELF, '/repo/bin/dev': 'changed' },
          stdout: { ...self.stdout, 'git branch --show-current': `${branch}\n` },
          kinds: self.kinds,
        });
        expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(1);
        expect(world.files.get('/repo/bin/dev')).toBe('changed');
        expect(world.shown.join('\n')).toContain(`on its main branch ${branch}`);
      }
    });

    it('refuses when the paths it writes have uncommitted or ignored changes', async () => {
      const world = worldOf({
        files: { ...SOURCE_FILES, ...SELF, '/repo/bin/dev': 'changed' },
        stdout: { ...self.stdout, 'git status': '!! .project-template.json\n' },
        kinds: self.kinds,
      });
      expect(await runSync(places, { ...sync, paths: ['/main'] }, world.effects)).toBe(1);
      expect(world.files.get('/repo/bin/dev')).toBe('changed');
      expect(world.shown.join('\n')).toContain(
        'This repository has uncommitted or ignored changes in the paths that sync writes',
      );
    });
  });

  describe('runSync() choosing projects', () => {
    it('syncs the projects of arc that have the marker file, not the others', async () => {
      const world = worldOf();
      await runSync(places, check, world.effects);
      expect(world.shown.join('\n')).not.toContain('plain');
    });

    it('limits the projects with --only, and fails with a usage code for an unknown one', async () => {
      const world = worldOf();
      expect(await runSync(places, { ...check, only: ['proj'] }, world.effects)).toBe(0);
      expect(await runSync(places, { ...check, only: ['other'] }, world.effects)).toBe(2);
      expect(world.shown.at(-1)).toBe('err: Unknown project: other. The projects are: proj');
    });

    it('refuses a path that is not a Git repository', async () => {
      const world = worldOf({ kinds: { '/work/x': 'folder' } });
      expect(await runSync(places, { ...check, paths: ['x'] }, world.effects)).toBe(1);
      expect(world.shown.at(-1)).toBe('err: /work/x is not a Git repository: it has no .git');
    });

    it('fails when arc cannot list the projects', async () => {
      const world = worldOf({ failing: ['arc projects local'] });
      expect(await runSync(places, check, world.effects)).toBe(1);
      expect(world.shown.at(-1)).toBe(
        'err: Could not list the projects: arc projects local failed',
      );
    });

    it('fails before any project when a layer is unsound', async () => {
      const world = worldOf({
        files: { ...SOURCE_FILES, ...SYNCED, '/repo/layers/tooling/stray.md': 'stray' },
      });
      expect(await runSync(places, check, world.effects)).toBe(1);
      expect(world.shown).toEqual(['err: layers/tooling/stray.md is not in its sync.json']);
    });
  });

  describe('runSync() with layers', () => {
    // A base layer that the tooling layer requires, which starts a README and
    // merges a .gitignore block.
    const BASE: Readonly<Record<string, string>> = {
      '/repo/layers/base/sync.json': JSON.stringify({
        description: 'The base.',
        requires: [],
        owned: { files: [], folders: [] },
        starting: ['README.md'],
        merged: {
          json: [],
          text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }],
        },
      }),
      '/repo/layers/base/README.md': '# {{name}}\n',
      '/repo/layers/base/gitignore.lines': '/.scratch/temp/\n',
      '/repo/layers/tooling/sync.json': manifest.replace('"requires":[]', '"requires":["base"]'),
    };
    const BLOCK =
      "# project-template begin: the template's sync overwrites edits from here to the end line\n/.scratch/temp/\n# project-template end\n";

    it('replaces the old marker with one that lists the tooling layer, and notes the missing base', async () => {
      const { ['/p/proj/.project-template.json']: _marker, ...without } = SYNCED;
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...BASE,
          ...without,
          '/p/proj/tools/project-tooling.json': `{ "commit": "${OLD}" }\n`,
        },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.files.get(`${WORKTREE}/.project-template.json`)).toBe(markerAt(COMMIT));
      expect(world.files.has(`${WORKTREE}/tools/project-tooling.json`)).toBe(false);
      expect(world.files.has(`${WORKTREE}/.gitignore`)).toBe(false);
      expect(world.shown).toContain(
        'out:   note: tooling requires base, which the project lacks; its other layers are synced',
      );
      expect(world.shown).toContain('out:   removed tools/project-tooling.json');
      expect(world.steps.find((step) => step.includes('git commit'))).toContain(
        '-- .project-template.json tools/project-tooling.json',
      );
    });

    it('notes the missing base in a check, which is no difference', async () => {
      const world = worldOf({ files: { ...SOURCE_FILES, ...BASE, ...SYNCED } });
      expect(await runSync(places, check, world.effects)).toBe(0);
      expect(world.shown).toEqual([
        'out: == proj',
        'out:   note: tooling requires base, which the project lacks; its other layers are synced',
        'out: The project matches the template.',
      ]);
    });

    it("syncs every layer of the marker: the base block in .gitignore, keeping the project's lines", async () => {
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...BASE,
          ...SYNCED,
          '/p/proj/.project-template.json': markerText({
            commit: OLD,
            layers: ['base', 'tooling'],
          }),
          '/p/proj/.gitignore': '/own/\n',
        },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.files.get(`${WORKTREE}/.gitignore`)).toBe(`/own/\n\n${BLOCK}`);
      expect(world.files.get(`${WORKTREE}/.project-template.json`)).toBe(
        markerText({ commit: COMMIT, layers: ['base', 'tooling'] }),
      );
      expect(world.files.has(`${WORKTREE}/README.md`)).toBe(false);
      expect(world.shown).toContain('out:   updated .gitignore (block)');
    });

    it('commits a project without the tooling layer with no verify', async () => {
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...BASE,
          '/p/proj/.project-template.json': markerText({ commit: OLD, layers: ['base'] }),
          '/p/proj/README.md': '# proj\n',
        },
      });
      expect(await runSync(places, sync, world.effects)).toBe(0);
      expect(world.files.get(`${WORKTREE}/.gitignore`)).toBe(BLOCK);
      expect(world.steps.some((step) => step.includes('verify'))).toBe(false);
      expect(world.steps.some((step) => step.includes('git commit'))).toBe(true);
    });

    describe('with a package.json at the root', () => {
      const ROOT: Readonly<Record<string, string>> = {
        '/repo/layers/workspace/sync.json': JSON.stringify({
          description: 'A workspace.',
          requires: ['tooling'],
          owned: { files: [], folders: [] },
          starting: ['package.json'],
          merged: {
            json: [{ path: 'package.json', fields: [], objects: ['catalog'], lists: [] }],
            text: [],
          },
        }),
        '/repo/layers/workspace/package.json':
          '{ "name": "{{name}}", "catalog": { "vitest": "2.0.0" } }',
      };
      const projectAt = (version: string): Readonly<Record<string, string>> => ({
        ...SOURCE_FILES,
        ...ROOT,
        ...SYNCED,
        '/p/proj/package.json': JSON.stringify({
          name: 'proj',
          dependencies: { cli: 'link:.links/mrzli-jslib/cli' },
          catalog: { vitest: version, own: '1.0.0' },
        }),
        '/p/proj/bun.lock': 'lock',
        '/p/proj/.project-template.json': markerText({
          commit: OLD,
          layers: ['tooling', 'workspace'],
        }),
      });

      it('links, installs and commits the lockfile when the package.json changes', async () => {
        const world = worldOf({ files: projectAt('1.0.0') });
        expect(await runSync(places, sync, world.effects)).toBe(0);
        const at = world.steps.indexOf(`link ${WORKTREE}/.links/mrzli-jslib/cli -> /owner/cli`);
        expect(world.steps.slice(at, at + 3)).toEqual([
          `link ${WORKTREE}/.links/mrzli-jslib/cli -> /owner/cli`,
          `${WORKTREE}: /runtime/bun install`,
          `${WORKTREE}: ${WORKTREE}/bin/dev verify`,
        ]);
        expect(world.steps).toContain(
          `${WORKTREE}: git add --all -- package.json .project-template.json bun.lock`,
        );
      });

      it('stages no lockfile when bun writes none', async () => {
        const { '/p/proj/bun.lock': _lock, ...files } = projectAt('1.0.0');
        const world = worldOf({ files });
        expect(await runSync(places, sync, world.effects)).toBe(0);
        expect(world.steps).toContain(
          `${WORKTREE}: git add --all -- package.json .project-template.json`,
        );
      });

      it('installs nothing when the package.json stays', async () => {
        const world = worldOf({ files: projectAt('2.0.0') });
        expect(await runSync(places, sync, world.effects)).toBe(0);
        expect(world.steps).not.toContain(`${WORKTREE}: /runtime/bun install`);
        expect(world.steps).toContain(`${WORKTREE}: git add --all -- .project-template.json`);
      });

      it('keeps the worktree and runs no verify when the install fails', async () => {
        const world = worldOf({
          files: projectAt('1.0.0'),
          failing: ['bun install at the root'],
        });
        expect(await runSync(places, sync, world.effects)).toBe(1);
        expect(world.steps.join('\n')).not.toContain('bin/dev verify');
        expect(world.shown.join('\n')).toContain(
          `proj: bun install in ${WORKTREE} failed: exit status 1. The synced files stay uncommitted`,
        );
      });
    });

    it('fails a project whose marker is invalid or lists an unknown layer', async () => {
      const invalid = worldOf({
        files: { ...SOURCE_FILES, ...SYNCED, '/p/proj/.project-template.json': '{}' },
      });
      expect(await runSync(places, check, invalid.effects)).toBe(1);
      expect(invalid.shown).toContain(
        'err:   proj: Its .project-template.json is not valid: it needs a commit and a list of layers.',
      );
      const unknown = worldOf({
        files: {
          ...SOURCE_FILES,
          ...SYNCED,
          '/p/proj/.project-template.json': markerText({ commit: OLD, layers: ['nope'] }),
        },
      });
      expect(await runSync(places, check, unknown.effects)).toBe(1);
      expect(unknown.shown).toContain(
        'err:   proj: Its .project-template.json lists layers that the template lacks: nope.',
      );
    });

    it('finds the projects of arc by the old marker too', async () => {
      const { ['/p/proj/.project-template.json']: _marker, ...without } = SYNCED;
      const world = worldOf({
        files: {
          ...SOURCE_FILES,
          ...without,
          '/p/proj/tools/project-tooling.json': `{ "commit": "${OLD}" }\n`,
        },
      });
      expect(await runSync(places, check, world.effects)).toBe(1);
      expect(world.shown).toContain('out:   missing .project-template.json');
      expect(world.shown).toContain('out:   extra tools/project-tooling.json');
    });
  });
});
