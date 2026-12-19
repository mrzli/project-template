import { describe, expect, it } from 'bun:test';

import type { ProgramEnd, Step } from '../src/bootstrap';
import type { PathKind } from '../src/effects';
import { type InitEffects, runInit } from '../src/run-init';
import { manifestOf } from './layer-fixture';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';

const ARGS = { path: 'my-app', description: 'My app.' };

interface World {
  // Files in the layers and the target, by absolute path. Each has the mode
  // 0o755.
  readonly files?: Readonly<Record<string, string>>;
  // Paths that exist, by absolute path, with their kind.
  readonly kinds?: Readonly<Record<string, PathKind>>;
  // The standard output of the captured steps, by step name.
  readonly stdout?: Readonly<Record<string, string>>;
  readonly verify?: ProgramEnd;
  // Step names whose captured run fails.
  readonly failing?: readonly string[];
}

const LAYER_FILES: Readonly<Record<string, string>> = {
  '/repo/layers/base/sync.json': JSON.stringify(
    manifestOf({
      starting: ['README.md'],
      merged: { json: [], text: [{ path: '.gitignore', comment: '#' }] },
    }),
  ),
  '/repo/layers/base/README.md': '# {{name}}\n\n{{description}}\n',
  '/repo/layers/base/.gitignore': '/tmp/\n',
  '/repo/layers/tooling/sync.json': JSON.stringify(
    manifestOf({
      requires: ['base'],
      owned: { files: ['bin/dev'], folders: ['tools/src/bootstrap'] },
      starting: ['tools/package.json'],
    }),
  ),
  '/repo/layers/tooling/bin/dev': 'dev',
  '/repo/layers/tooling/tools/src/bootstrap/index.ts': 'index',
  '/repo/layers/tooling/tools/package.json': '{ "name": "{{name}}-tooling" }',
};

const TARGET_KINDS: Readonly<Record<string, PathKind>> = {
  '/work/my-app': 'folder',
  '/work/my-app/.git': 'folder',
};

const BLOCK =
  "# project-template begin: the template's sync overwrites edits from here to the end line\n/tmp/\n# project-template end\n";

function worldOf(world: World = {}) {
  const done: string[] = [];
  const captured: Step[] = [];
  const shown: string[] = [];
  const files = world.files ?? LAYER_FILES;
  const kinds = world.kinds ?? TARGET_KINDS;
  const stdout: Readonly<Record<string, string>> = {
    'git log of the layers': `${COMMIT}\n`,
    ...world.stdout,
  };
  const effects: InitEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    writeText: (path, content) => {
      done.push(`write ${path}: ${content}`);
      return Promise.resolve();
    },
    readTemplateFile: (path) => {
      const content = files[path];
      return Promise.resolve(
        content === undefined
          ? undefined
          : { bytes: new TextEncoder().encode(content), mode: 0o755 },
      );
    },
    writeFile: (path, bytes, mode) => {
      done.push(`write ${path} ${mode.toString(8)}: ${new TextDecoder().decode(bytes)}`);
      return Promise.resolve();
    },
    removeFile: (path) => {
      done.push(`remove ${path}`);
      return Promise.resolve();
    },
    listFiles: (folder) =>
      Promise.resolve(
        Object.keys(files)
          .filter((path) => path.startsWith(`${folder}/`))
          .map((path) => path.slice(folder.length + 1))
          .toSorted(),
      ),
    pathKind: (path) => Promise.resolve(kinds[path] ?? 'missing'),
    runStepCaptured: (step: Step) => {
      captured.push(step);
      return Promise.resolve({
        problem: world.failing?.includes(step.name) === true ? `${step.name} failed` : undefined,
        stdout: stdout[step.name] ?? '',
      });
    },
    runStep: (step: Step) => {
      done.push(`run ${step.cwd}: ${step.argv.join(' ')}`);
      return Promise.resolve(world.verify ?? { status: 0, problem: undefined });
    },
  };
  return { done, shown, captured, effects };
}

describe('run-init', () => {
  describe('runInit()', () => {
    it('copies the base and tooling layers, fills in the placeholders, writes the marker and runs verify', async () => {
      const world = worldOf();
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(0);
      expect(world.done).toEqual([
        'write /work/my-app/README.md 755: # my-app\n\nMy app.\n',
        'write /work/my-app/tools/package.json 755: { "name": "my-app-tooling" }',
        `write /work/my-app/.gitignore 755: ${BLOCK}`,
        'write /work/my-app/bin/dev 755: dev',
        'write /work/my-app/tools/src/bootstrap/index.ts 755: index',
        `write /work/my-app/.project-template.json: {\n  "commit": "${COMMIT}",\n  "layers": [\n    "base",\n    "tooling"\n  ]\n}\n`,
        'run /work/my-app: /work/my-app/bin/dev verify',
      ]);
    });

    it("keeps the target's own starting files and merges into its own .gitignore", async () => {
      const world = worldOf({
        files: {
          ...LAYER_FILES,
          '/work/my-app/README.md': '# Mine\n',
          '/work/my-app/.gitignore': '/own/\n',
        },
      });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(0);
      expect(world.done.some((line) => line.includes('README.md'))).toBe(false);
      expect(world.done).toContain(`write /work/my-app/.gitignore 755: /own/\n\n${BLOCK}`);
      expect(world.shown).toContain("out:   kept the project's own README.md");
    });

    it('resolves the path against the working folder', async () => {
      const world = worldOf();
      expect(
        await runInit('/repo', '/work/other', { ...ARGS, path: '../my-app' }, world.effects),
      ).toBe(0);
      expect(world.done.at(-1)).toBe('run /work/my-app: /work/my-app/bin/dev verify');
    });

    it("exits with verify's status when it fails", async () => {
      const world = worldOf({ verify: { status: 3, problem: 'exit status 3' } });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(3);
      expect(world.shown).toContain("err: the target's bin/dev verify failed: exit status 3");
    });

    it('refuses a target that has tools or a marker, and writes nothing', async () => {
      const world = worldOf({
        kinds: {
          ...TARGET_KINDS,
          '/work/my-app/tools': 'folder',
          '/work/my-app/.project-template.json': 'other',
        },
      });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown).toEqual([
        'err: /work/my-app has tools already',
        'err: /work/my-app has .project-template.json already',
        'err: init failed; nothing was written',
      ]);
    });

    it('refuses a target that is not a Git repository', async () => {
      const world = worldOf({ kinds: { '/work/my-app': 'folder' } });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
    });

    it('refuses a target that is not a folder', async () => {
      const world = worldOf({ kinds: {} });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.shown[0]).toBe('err: /work/my-app is not an existing folder');
    });

    it('refuses uncommitted changes in the layers', async () => {
      const world = worldOf({ stdout: { 'git status of the layers': ' M layers/base/x\n' } });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toContain('uncommitted or ignored files under layers/');
    });

    it('refuses uncommitted changes in the target paths', async () => {
      const world = worldOf({ stdout: { 'git status of the target': ' D tools/package.json\n' } });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toContain('uncommitted changes in the paths init writes');
    });

    it('refuses a starting file with an unknown placeholder, before writing', async () => {
      const world = worldOf({
        files: { ...LAYER_FILES, '/repo/layers/tooling/tools/package.json': '{{other}}' },
      });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.done).toEqual([]);
      expect(world.shown[0]).toBe(
        'err: The starting file tools/package.json has an unknown placeholder: {{other}}',
      );
    });

    it('asks the version control about the paths it writes in the target, the marker included', async () => {
      const world = worldOf();
      await runInit('/repo', '/work', ARGS, world.effects);
      const status = world.captured.find((step) => step.name === 'git status of the target');
      expect(status?.cwd).toBe('/work/my-app');
      expect(status?.argv).toEqual([
        'git',
        'status',
        '--porcelain',
        '--untracked-files=all',
        '--',
        'README.md',
        'tools/package.json',
        '.gitignore',
        'bin/dev',
        'tools/src/bootstrap/index.ts',
        '.project-template.json',
      ]);
    });

    it('refuses when a captured step fails', async () => {
      const names = [
        'git status of the layers',
        'git log of the layers',
        'git status of the target',
      ];
      for (const name of names) {
        const world = worldOf({ failing: [name] });
        expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
        expect(world.done).toEqual([]);
      }
    });

    it('refuses when the template has no layers', async () => {
      const world = worldOf({ files: {} });
      expect(await runInit('/repo', '/work', ARGS, world.effects)).toBe(1);
      expect(world.shown[0]).toBe('err: layers/ holds no layer');
    });
  });
});
