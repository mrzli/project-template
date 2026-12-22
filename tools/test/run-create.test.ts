import { describe, expect, it } from 'bun:test';

import type { ProgramEnd } from '../src/bootstrap';
import { type CreateArgs, FIRST_COMMIT_MESSAGE, runCreate } from '../src/run-create';
import { BLOCK, COMMIT, LAYER_FILES, WORKSPACE_FILES, worldOf, type World } from './world-fixture';

const KINDS: World['kinds'] = { '/work/mrzli': 'folder' };

const PLACES = { repositoryFolder: '/repo', workingFolder: '/work', bun: '/runtime/bun' } as const;

const ARGS: CreateArgs = {
  path: 'mrzli/my-app',
  layers: ['base', 'tooling'],
  description: 'My app.',
  visibility: undefined,
};

const VERIFY = "the new project's bin/dev verify, which installs the packages first";

const MARKER = `write /work/mrzli/my-app/.project-template.json: {\n  "commit": "${COMMIT}",\n  "layers": ["base", "tooling"]\n}\n`;

describe('run-create', () => {
  describe('runCreate()', () => {
    it('writes the layers with the placeholders filled and the fill marks left, the marker, then inits, verifies and commits', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runCreate(PLACES, ARGS, world.effects)).toBe(0);
      expect(world.done).toEqual([
        'write /work/mrzli/my-app/README.md 755: # my-app\n\nMy app.\n\n<!-- fill: the purpose -->\n',
        'write /work/mrzli/my-app/tools/package.json 755: { "name": "my-app-tooling" }',
        `write /work/mrzli/my-app/.gitignore 755: ${BLOCK}`,
        'write /work/mrzli/my-app/bin/dev 755: dev',
        'write /work/mrzli/my-app/tools/src/bootstrap/index.ts 755: index',
        MARKER,
        'run /work/mrzli/my-app: git init --quiet --initial-branch=master',
        'run /work/mrzli/my-app: /work/mrzli/my-app/bin/dev verify',
        'run /work/mrzli/my-app: git add --all',
        `run /work/mrzli/my-app: git commit --quiet --message ${FIRST_COMMIT_MESSAGE}`,
      ]);
    });

    describe('with a package.json at the root', () => {
      const project = '/work/mrzli/my-app';
      const args = { ...ARGS, layers: ['base', 'tooling', 'workspace'] };
      const world: World = {
        kinds: KINDS,
        files: WORKSPACE_FILES,
        stdout: { 'git rev-parse': `${project}/.git\n` },
      };

      it('links the libraries beside the owner folder and installs before verify', async () => {
        const { done, effects } = worldOf(world);
        expect(await runCreate(PLACES, args, effects)).toBe(0);
        expect(done.filter((line) => !line.startsWith('write'))).toEqual([
          `run ${project}: git init --quiet --initial-branch=master`,
          `link ${project}/.links/mrzli-jslib/text /work/mrzli-jslib/text`,
          `run ${project}: /runtime/bun install`,
          `run ${project}: ${project}/bin/dev verify`,
          `run ${project}: git add --all`,
          `run ${project}: git commit --quiet --message ${FIRST_COMMIT_MESSAGE}`,
        ]);
      });

      it('removes the folder and runs no verify when the install fails', async () => {
        const ends = { 'bun install at the root': { status: 1, problem: 'exit status 1' } };
        const { done, shown, effects } = worldOf({ ...world, ends });
        expect(await runCreate(PLACES, args, effects)).toBe(1);
        expect(done.at(-1)).toBe(`remove folder ${project}`);
        expect(done.join('\n')).not.toContain('bin/dev verify');
        expect(shown).toContain(`err: bun install in ${project} failed: exit status 1`);
      });
    });

    it('skips verify for a project without the tooling layer', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runCreate(PLACES, { ...ARGS, layers: ['base'] }, world.effects)).toBe(0);
      expect(world.done.some((line) => line.includes('verify'))).toBe(false);
      expect(world.done.at(-1)).toContain('git commit');
    });

    it('names a layer that the list lacks, and writes nothing', async () => {
      const world = worldOf({ kinds: KINDS });
      const args = { ...ARGS, layers: ['languages/rust', 'tooling'] };
      expect(await runCreate(PLACES, args, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        'err: languages/rust requires the layer base, which --layers lacks',
        'err: tooling requires the layer base, which --layers lacks',
        'err: create failed; nothing was written',
      ]);
    });

    it('refuses a layer that does not exist', async () => {
      const world = worldOf({ kinds: KINDS });
      expect(await runCreate(PLACES, { ...ARGS, layers: ['nope'] }, world.effects)).toBe(1);
      expect(world.shown[0]).toBe('err: nope is no layer of the template (--layers)');
    });

    it('reports a path that exists and a bad name together, and refuses a missing owner folder', async () => {
      const world = worldOf({
        kinds: { '/work/mrzli': 'folder', '/work/mrzli/Bad': 'folder' },
      });
      expect(await runCreate(PLACES, { ...ARGS, path: 'mrzli/Bad' }, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown.filter((line) => line.startsWith('err:'))).toEqual([
        "err: The project's folder name must be lowercase letters, digits, dots, hyphens and underscores, starting with a letter or digit, because the package is named <folder>-tooling: Bad",
        'err: /work/mrzli/Bad exists already',
        'err: create failed; nothing was written',
      ]);

      const noOwner = worldOf();
      expect(await runCreate(PLACES, ARGS, noOwner.effects)).toBe(1);
      expect(noOwner.shown[0]).toBe('err: The owner folder /work/mrzli is not an existing folder');
    });

    it('refuses a name that Cargo rejects with the Rust layer, and writes nothing', async () => {
      const layers = ['base', 'tooling', 'languages/rust'];
      const args = { ...ARGS, path: 'mrzli/my.app' };
      const world = worldOf({ kinds: KINDS });
      expect(await runCreate(PLACES, { ...args, layers }, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        "err: The project's folder name cannot name a Cargo package, which the layer languages/rust needs, because it has a dot: my.app",
        'err: create failed; nothing was written',
      ]);

      const withoutRust = worldOf({ kinds: KINDS });
      expect(await runCreate(PLACES, args, withoutRust.effects)).toBe(0);
    });

    it('refuses uncommitted changes in the layers', async () => {
      const world = worldOf({
        kinds: KINDS,
        stdout: { 'git status of the layers': ' M layers/base/x\n' },
      });
      expect(await runCreate(PLACES, ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toContain('uncommitted or ignored files under layers/');
    });

    it('refuses a starting file with an unknown placeholder before writing', async () => {
      const world = worldOf({
        kinds: KINDS,
        files: { ...LAYER_FILES, '/repo/layers/tooling/tools/package.json': '{{other}}' },
      });
      expect(await runCreate(PLACES, ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
    });

    it('removes the unfinished folder when verify fails, and its output stays on the terminal', async () => {
      const world = worldOf({
        kinds: KINDS,
        ends: { [VERIFY]: { status: 3, problem: 'exit status 3' } },
      });
      expect(await runCreate(PLACES, ARGS, world.effects)).toBe(3);
      expect(world.done.at(-1)).toBe('remove folder /work/mrzli/my-app');
      expect(world.done.some((line) => line.includes('git add'))).toBe(false);
      expect(world.shown).toContain(`err: ${VERIFY} failed: exit status 3`);
      expect(world.shown.at(-1)).toContain('removed the unfinished /work/mrzli/my-app');
    });

    it('removes the unfinished folder when git init, the commit or a write fails', async () => {
      const failed: readonly Record<string, ProgramEnd>[] = [
        { 'git init': { status: 1, problem: 'exit status 1' } },
        { 'the first commit': { status: 128, problem: 'exit status 128' } },
      ];
      for (const ends of failed) {
        const world = worldOf({ kinds: KINDS, ends });
        expect(await runCreate(PLACES, ARGS, world.effects)).not.toBe(0);
        expect(world.done.at(-1)).toBe('remove folder /work/mrzli/my-app');
      }
      const world = worldOf({
        kinds: KINDS,
        throwing: ['/work/mrzli/my-app/.project-template.json'],
      });
      expect(await runCreate(PLACES, ARGS, world.effects)).toBe(1);
      expect(world.done.at(-1)).toBe('remove folder /work/mrzli/my-app');
    });

    describe('with --repo', () => {
      const withRepo: CreateArgs = { ...ARGS, visibility: 'private' };

      it('creates the repository after the local project, and pushes nothing', async () => {
        const world = worldOf({ kinds: KINDS });
        expect(await runCreate(PLACES, withRepo, world.effects)).toBe(0);
        expect(world.done.slice(-3)).toEqual([
          `run /work/mrzli/my-app: git commit --quiet --message ${FIRST_COMMIT_MESSAGE}`,
          'run /work/mrzli/my-app: gh repo create mrzli/my-app --private --description=My app.',
          'run /work/mrzli/my-app: git remote add origin git@github.com:mrzli/my-app.git',
        ]);
        expect(world.done.some((line) => line.includes('push'))).toBe(false);
      });

      it('checks GitHub first and writes nothing when it is not logged in or has the name', async () => {
        const loggedOut = worldOf({ kinds: KINDS, failing: ['check the GitHub login'] });
        expect(await runCreate(PLACES, withRepo, loggedOut.effects)).toBe(1);
        expect(loggedOut.done).toEqual([]);
        expect(loggedOut.shown[0]).toContain('not logged in');

        const taken = worldOf({
          kinds: KINDS,
          stdout: { 'list repositories': '[{"name":"My-App"},{"name":"my-app"}]' },
        });
        expect(await runCreate(PLACES, withRepo, taken.effects)).toBe(1);
        expect(taken.done).toEqual([]);
        expect(taken.shown[0]).toBe('err: The GitHub repository mrzli/my-app exists already.');
      });

      it('keeps the local project when the repository fails, and says to run repo create', async () => {
        const world = worldOf({
          kinds: KINDS,
          ends: { 'create GitHub repository': { status: 1, problem: 'exit status 1' } },
        });
        expect(await runCreate(PLACES, withRepo, world.effects)).toBe(1);
        expect(world.done.some((line) => line.startsWith('remove'))).toBe(false);
        expect(world.shown.at(-1)).toBe(
          "err: The local project /work/mrzli/my-app is kept. Run bin/dev repo create mrzli/my-app --visibility private --description 'My app.' to create the GitHub repository.",
        );
      });

      it('quotes the description in the repo create hint for a POSIX shell', async () => {
        const world = worldOf({
          kinds: KINDS,
          ends: { 'create GitHub repository': { status: 1, problem: 'exit status 1' } },
        });
        const args: CreateArgs = { ...withRepo, description: "Bob's $HOME app." };
        expect(await runCreate(PLACES, args, world.effects)).toBe(1);
        expect(world.shown.at(-1)).toContain(
          String.raw`--description 'Bob'\''s $HOME app.' to create`,
        );
      });

      it('does not say to run repo create when the repository exists but origin failed', async () => {
        const world = worldOf({
          kinds: KINDS,
          ends: { 'set origin remote': { status: 2, problem: 'exit status 2' } },
        });
        expect(await runCreate(PLACES, withRepo, world.effects)).toBe(2);
        expect(world.shown.join('\n')).toContain('was created, but origin is not set');
        expect(world.shown.join('\n')).not.toContain('Run bin/dev repo create');
      });

      it('does not create the repository when the local project failed', async () => {
        const world = worldOf({
          kinds: KINDS,
          ends: { 'git init': { status: 1, problem: 'exit status 1' } },
        });
        expect(await runCreate(PLACES, withRepo, world.effects)).toBe(1);
        expect(world.done.some((line) => line.includes('gh repo create'))).toBe(false);
      });
    });
  });
});
