import { describe, expect, it } from 'bun:test';

import { markerText } from '../src/marker';
import { runAdd } from '../src/run-add';
import { manifestOf } from './layer-fixture';
import { BLOCK, COMMIT, LAYER_FILES, WORKSPACE_FILES, worldOf, type World } from './world-fixture';

const KINDS: World['kinds'] = {
  '/work/mrzli/my-app': 'folder',
  '/work/mrzli/my-app/.git': 'folder',
};

const PLACES = { repositoryFolder: '/repo', workingFolder: '/work', bun: '/runtime/bun' } as const;

const ARGS = { path: 'mrzli/my-app', layers: ['base', 'tooling'] };

const VERIFY = "the project's bin/dev verify";

function marker(layers: readonly string[]): string {
  return markerText({ commit: COMMIT, layers });
}

describe('run-add', () => {
  describe('runAdd()', () => {
    it('writes the layers, fills the placeholders, writes the marker and runs verify', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runAdd(PLACES, ARGS, world.effects)).toBe(0);
      expect(world.done).toEqual([
        "write /work/mrzli/my-app/README.md 755: # my-app\n\n<!-- fill: the project's description -->\n\n<!-- fill: the purpose -->\n",
        'write /work/mrzli/my-app/tools/package.json 755: { "name": "my-app-tooling" }',
        `write /work/mrzli/my-app/.gitignore 755: ${BLOCK}`,
        'write /work/mrzli/my-app/bin/dev 755: dev',
        'write /work/mrzli/my-app/tools/src/bootstrap/index.ts 755: index',
        `write /work/mrzli/my-app/.project-template.json: ${marker(['base', 'tooling'])}`,
        `run /work/mrzli/my-app: /work/mrzli/my-app/bin/dev verify`,
      ]);
      expect(world.done.some((line) => line.includes('git commit'))).toBe(false);
    });

    it("keeps the project's own starting files and reports them", async () => {
      const world = worldOf({
        kinds: KINDS,
        files: {
          ...LAYER_FILES,
          '/work/mrzli/my-app/README.md': '# Mine\n',
          '/work/mrzli/my-app/.gitignore': '/own/\n',
        },
      });
      expect(await runAdd(PLACES, ARGS, world.effects)).toBe(0);
      expect(world.done.some((line) => line.includes('README.md'))).toBe(false);
      expect(world.done).toContain(`write /work/mrzli/my-app/.gitignore 755: /own/\n\n${BLOCK}`);
      expect(world.shown).toContain("out:   kept the project's own README.md");
    });

    it('adds a layer to a project with a marker, keeps its layers in the marker, and skips verify without tooling', async () => {
      const world = worldOf({
        kinds: KINDS,
        files: {
          ...LAYER_FILES,
          '/work/mrzli/my-app/.project-template.json': marker(['base']),
        },
      });
      expect(await runAdd(PLACES, { ...ARGS, layers: ['tooling'] }, world.effects)).toBe(0);
      expect(world.done.at(-2)).toBe(
        `write /work/mrzli/my-app/.project-template.json: ${marker(['base', 'tooling'])}`,
      );
      expect(world.done.at(-1)).toContain('bin/dev verify');
      expect(world.done.some((line) => line.endsWith('README.md'))).toBe(false);

      const base = worldOf({ kinds: KINDS });
      expect(await runAdd(PLACES, { ...ARGS, layers: ['base'] }, base.effects)).toBe(0);
      expect(base.done.some((line) => line.includes('verify'))).toBe(false);
    });

    it('replaces the old marker with the new one, listing tooling and the layers added', async () => {
      const world = worldOf({
        kinds: KINDS,
        files: {
          ...LAYER_FILES,
          '/work/mrzli/my-app/tools/project-tooling.json': `{"commit":"${COMMIT}"}`,
        },
      });
      expect(await runAdd(PLACES, { ...ARGS, layers: ['base'] }, world.effects)).toBe(0);
      expect(world.done).toContain('remove /work/mrzli/my-app/tools/project-tooling.json');
      expect(world.done).toContain(
        `write /work/mrzli/my-app/.project-template.json: ${marker(['tooling', 'base'])}`,
      );
    });

    it('refuses a layer that the project has already', async () => {
      const world = worldOf({
        kinds: KINDS,
        files: { ...LAYER_FILES, '/work/mrzli/my-app/.project-template.json': marker(['base']) },
      });
      expect(await runAdd(PLACES, ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        'err: /work/mrzli/my-app has the layer base already',
        'err: add failed; nothing was written',
      ]);
    });

    it('refuses a layer whose requirements the project and the list lack', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runAdd(PLACES, { ...ARGS, layers: ['tooling'] }, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toBe(
        "err: tooling requires the layer base, which the project's layers and the list lacks",
      );
    });

    describe('with the Rust layer', () => {
      const target = '/work/mrzli/2d';
      const kinds: World['kinds'] = { [target]: 'folder', [`${target}/.git`]: 'folder' };
      const all = ['base', 'tooling', 'languages/rust'];
      const args = { path: 'mrzli/2d', layers: all };

      it('refuses a name that Cargo rejects when it would write a Cargo.toml that takes it', async () => {
        const world = worldOf({ kinds });
        expect(await runAdd(PLACES, args, world.effects)).toBe(1);
        expect(world.done).toEqual([]);
        expect(world.shown).toEqual([
          "err: The project's folder name cannot name a Cargo package, which the layer languages/rust needs, because it starts with a digit: 2d",
          'err: add failed; nothing was written',
        ]);
      });

      it('accepts the name and leaves the starting program out when the project has its own root Cargo.toml', async () => {
        const world = worldOf({
          kinds,
          files: { ...LAYER_FILES, [`${target}/Cargo.toml`]: '[package]\nname = "own"\n' },
        });
        expect(await runAdd(PLACES, args, world.effects)).toBe(0);
        expect(world.done.some((line) => line.includes('Cargo.toml'))).toBe(false);
        expect(world.done.some((line) => line.includes('main.rs'))).toBe(false);
        expect(world.done).toContain(`write ${target}/rustfmt.toml 755: edition = "2024"\n`);
        expect(world.shown).toContain("out:   kept the project's own Cargo.toml");
        expect(world.shown.filter((line) => line.includes('left out'))).toEqual([
          'out:   left out apps/cli/Cargo.toml, since the project has its own Cargo.toml',
          'out:   left out apps/cli/src/main.rs, since the project has its own Cargo.toml',
        ]);
      });

      it('accepts the name when the project has the Rust layer already', async () => {
        const world = worldOf({
          kinds,
          files: {
            ...LAYER_FILES,
            '/repo/layers/extra/sync.json': JSON.stringify(manifestOf({ description: 'Extra.' })),
            [`${target}/.project-template.json`]: marker(all),
          },
        });
        expect(await runAdd(PLACES, { ...args, layers: ['extra'] }, world.effects)).toBe(0);
        expect(world.done.some((line) => line.includes('Cargo.toml'))).toBe(false);
      });
    });

    describe('with a layer that starts an app', () => {
      const target = '/work/mrzli/my-app';
      const args = { ...ARGS, layers: ['base', 'page'] };
      const files = {
        ...LAYER_FILES,
        '/repo/layers/page/sync.json': JSON.stringify(
          manifestOf({
            requires: ['base'],
            owned: { files: ['page.json'], folders: [] },
            starting: ['apps/web/package.json', 'apps/web/index.html'],
          }),
        ),
        '/repo/layers/page/page.json': '{}\n',
        '/repo/layers/page/apps/web/package.json': '{ "name": "@{{name}}/web" }\n',
        '/repo/layers/page/apps/web/index.html': '<h1>{{name}}</h1>\n',
      };
      const listed = "git ls-files of the project's apps";

      it('writes the app into a project without one, also after its last one was deleted', async () => {
        const world = worldOf({
          kinds: KINDS,
          files: { ...files, [`${target}/package.json`]: '{}\n' },
          stdout: { [listed]: 'apps/old/package.json\0', 'git rev-parse': `${target}/.git\n` },
        });
        expect(await runAdd(PLACES, args, world.effects)).toBe(0);
        expect(world.done).toContain(`write ${target}/apps/web/index.html 755: <h1>my-app</h1>\n`);
        expect(world.shown.some((line) => line.includes('left out'))).toBe(false);
      });

      it('leaves the app out of a project with an app under another name, and adds the rest', async () => {
        const world = worldOf({
          kinds: KINDS,
          files: { ...files, [`${target}/apps/shop/package.json`]: '{}\n' },
          stdout: { [listed]: 'apps/shop/package.json\0' },
        });
        expect(await runAdd(PLACES, args, world.effects)).toBe(0);
        expect(world.done.some((line) => line.includes('apps/web'))).toBe(false);
        expect(world.done).toContain(`write ${target}/page.json 755: {}\n`);
        expect(world.shown.filter((line) => line.includes('left out'))).toEqual([
          'out:   left out apps/web/package.json, since the project has its own apps/shop/package.json',
          'out:   left out apps/web/index.html, since the project has its own apps/shop/package.json',
        ]);
      });

      it('refuses, and writes nothing, when Git cannot list the apps', async () => {
        const world = worldOf({ kinds: KINDS, files, failing: [listed] });
        expect(await runAdd(PLACES, args, world.effects)).toBe(1);
        expect(world.done).toEqual([]);
        expect(world.shown).toEqual([
          `err: ${listed} failed`,
          'err: add failed; nothing was written',
        ]);
      });
    });

    describe('with a folder name that starts with a dot', () => {
      const META: World['kinds'] = {
        '/work/mrzli/.meta': 'folder',
        '/work/mrzli/.meta/.git': 'folder',
      };
      const META_ARGS = { path: 'mrzli/.meta', layers: ['base'] };

      it('accepts it when no layer added starts a package that takes the name', async () => {
        const world = worldOf({ kinds: META });
        expect(await runAdd(PLACES, META_ARGS, world.effects)).toBe(0);
        expect(world.done).toContain(
          "write /work/mrzli/.meta/README.md 755: # .meta\n\n<!-- fill: the project's description -->\n\n<!-- fill: the purpose -->\n",
        );
      });

      it('refuses it when a layer added starts a package that takes the name', async () => {
        const world = worldOf({ kinds: META });
        const args = { ...META_ARGS, layers: ['base', 'tooling'] };
        expect(await runAdd(PLACES, args, world.effects)).toBe(1);
        expect(world.done).toEqual([]);
        expect(world.shown[0]).toContain(
          "err: The project's folder name must be lowercase letters, digits, dots, hyphens and underscores, starting with a letter or digit, because the package is named <folder>-tooling: .meta",
        );
      });

      it('accepts it when the project has that package already', async () => {
        const files = { ...LAYER_FILES, '/work/mrzli/.meta/tools/package.json': '{}\n' };
        const world = worldOf({ kinds: META, files });
        const args = { ...META_ARGS, layers: ['base', 'tooling'] };
        expect(await runAdd(PLACES, args, world.effects)).toBe(0);
      });

      it('still refuses a name with capitals', async () => {
        const kinds: World['kinds'] = {
          '/work/mrzli/.Meta': 'folder',
          '/work/mrzli/.Meta/.git': 'folder',
        };
        const world = worldOf({ kinds });
        expect(await runAdd(PLACES, { path: 'mrzli/.Meta', layers: ['base'] }, world.effects)).toBe(
          1,
        );
        expect(world.shown[0]).toContain('starting with a letter, digit or dot: .Meta');
      });
    });

    it('refuses an invalid marker, a missing folder, and a folder that is no Git repository', async () => {
      const invalid = worldOf({
        kinds: KINDS,
        files: { ...LAYER_FILES, '/work/mrzli/my-app/.project-template.json': 'nope' },
      });
      expect(await runAdd(PLACES, ARGS, invalid.effects)).toBe(1);
      expect(invalid.shown[0]).toContain('is not a valid marker file');

      const missing = worldOf();
      expect(await runAdd(PLACES, ARGS, missing.effects)).toBe(1);
      expect(missing.shown[0]).toBe('err: /work/mrzli/my-app is not an existing folder');

      const noGit = worldOf({ kinds: { '/work/mrzli/my-app': 'folder' } });
      expect(await runAdd(PLACES, ARGS, noGit.effects)).toBe(1);
      expect(noGit.shown[0]).toContain('is not a Git repository');
    });

    it('refuses uncommitted changes in the paths it writes', async () => {
      const world = worldOf({
        kinds: KINDS,
        stdout: { 'git status of the project': ' D tools/package.json\n' },
      });
      expect(await runAdd(PLACES, ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toContain('uncommitted changes in the paths add writes');
    });

    describe('with a package.json at the root', () => {
      const project = '/work/mrzli/my-app';
      const args = { ...ARGS, layers: ['base', 'tooling', 'workspace'] };
      const world: World = {
        kinds: KINDS,
        files: WORKSPACE_FILES,
        stdout: { 'git rev-parse': `${project}/.git\n` },
      };

      it('links the libraries and installs before verify, once the lockfile is clean', async () => {
        const { done, captured, effects } = worldOf(world);
        expect(await runAdd(PLACES, args, effects)).toBe(0);
        expect(done.filter((line) => !line.startsWith('write'))).toEqual([
          `link ${project}/.links/mrzli-jslib/text /work/mrzli-jslib/text`,
          `run ${project}: /runtime/bun install`,
          `run ${project}: ${project}/bin/dev verify`,
        ]);
        const status = captured.find(({ name }) => name === 'git status of the project');
        expect(status?.argv).toContain('bun.lock');
      });

      it('runs no verify when the install fails', async () => {
        const ends = { 'bun install at the root': { status: 2, problem: 'exit status 2' } };
        const { done, shown, effects } = worldOf({ ...world, ends });
        expect(await runAdd(PLACES, args, effects)).toBe(1);
        expect(done.at(-1)).toBe(`run ${project}: /runtime/bun install`);
        expect(shown.slice(-2)).toEqual([
          `err: bun install in ${project} failed: exit status 2`,
          `err: The files that add wrote stay in ${project}, uncommitted. Undo them there, fix the cause, and run add again.`,
        ]);
      });

      it('refuses a catalog in a package.json without workspaces, and writes nothing', async () => {
        const files = {
          ...WORKSPACE_FILES,
          '/repo/layers/workspace/sync.json': JSON.stringify(
            manifestOf({
              requires: ['base', 'tooling'],
              merged: {
                json: [{ path: 'package.json', fields: [], objects: ['catalog'], lists: [] }],
                text: [],
              },
            }),
          ),
          '/repo/layers/workspace/package.json': '{ "catalog": { "vitest": "1.0.0" } }',
          [`${project}/package.json`]: '{ "name": "own" }',
        };
        const { done, shown, effects } = worldOf({ ...world, files });
        expect(await runAdd(PLACES, args, effects)).toBe(1);
        expect(done).toEqual([]);
        expect(shown[0]).toContain('which Bun allows only with a workspaces list');
      });

      it('installs nothing when the project has the package.json already', async () => {
        const files = { ...WORKSPACE_FILES, [`${project}/package.json`]: '{}' };
        const { done, effects } = worldOf({ ...world, files });
        expect(await runAdd(PLACES, args, effects)).toBe(0);
        expect(done).not.toContain(`run ${project}: /runtime/bun install`);
      });
    });

    it("exits with verify's status when it fails", async () => {
      const world = worldOf({
        kinds: KINDS,
        ends: { [VERIFY]: { status: 3, problem: 'exit status 3' } },
      });
      expect(await runAdd(PLACES, ARGS, world.effects)).toBe(3);
      expect(world.shown).toContain(`err: ${VERIFY} failed: exit status 3`);
    });
  });
});
