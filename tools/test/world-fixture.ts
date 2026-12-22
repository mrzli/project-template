import type { ProgramEnd, Step } from '../src/bootstrap';
import type { PathKind } from '../src/effects';
import type { AddEffects } from '../src/run-add';
import type { CreateEffects } from '../src/run-create';
import type { LayersEffects } from '../src/run-layers';
import type { UnfilledEffects } from '../src/run-unfilled';
import type { VerifyLayersEffects } from '../src/run-verify-layers';
import { manifestOf } from './layer-fixture';

// A fake outside world for the commands: files, the kinds of paths, and the
// answers of the programs, with a record of what the commands did.

export const COMMIT = '0123456789abcdef0123456789abcdef01234567';

// What the fake world holds.
export interface World {
  // Files, by absolute path. Each has the mode 0o755.
  readonly files?: Readonly<Record<string, string>>;
  // What exists, by absolute path.
  readonly kinds?: Readonly<Record<string, PathKind>>;
  // The standard output of the captured steps, by step name.
  readonly stdout?: Readonly<Record<string, string>>;
  // How the steps that run on the terminal end, by step name.
  readonly ends?: Readonly<Record<string, ProgramEnd>>;
  // Step names whose captured run fails.
  readonly failing?: readonly string[];
  // Paths whose writing throws.
  readonly throwing?: readonly string[];
}

// The template's layers: base with a README and a .gitignore block, tooling,
// and a rust layer that requires both.
export const LAYER_FILES: Readonly<Record<string, string>> = {
  '/repo/layers/base/sync.json': JSON.stringify(
    manifestOf({
      description: 'Every project.',
      starting: ['README.md'],
      merged: { json: [], text: [{ path: '.gitignore', source: 'gitignore.lines', comment: '#' }] },
    }),
  ),
  '/repo/layers/base/README.md': '# {{name}}\n\n{{description}}\n\n<!-- fill: the purpose -->\n',
  '/repo/layers/base/gitignore.lines': '/tmp/\n',
  '/repo/layers/tooling/sync.json': JSON.stringify(
    manifestOf({
      description: 'bin/dev.',
      requires: ['base'],
      owned: { files: ['bin/dev'], folders: ['tools/src/bootstrap'] },
      starting: ['tools/package.json'],
    }),
  ),
  '/repo/layers/tooling/bin/dev': 'dev',
  '/repo/layers/tooling/tools/src/bootstrap/index.ts': 'index',
  '/repo/layers/tooling/tools/package.json': '{ "name": "{{name}}-tooling" }',
  '/repo/layers/languages/rust/sync.json': JSON.stringify(
    manifestOf({
      description: 'Rust.',
      requires: ['base', 'tooling'],
      owned: { files: ['rustfmt.toml'], folders: [] },
      starting: ['Cargo.toml', 'apps/cli/Cargo.toml', 'apps/cli/src/main.rs'],
    }),
  ),
  '/repo/layers/languages/rust/rustfmt.toml': 'edition = "2024"\n',
  '/repo/layers/languages/rust/Cargo.toml': '[workspace]\nmembers = ["apps/cli"]\n',
  '/repo/layers/languages/rust/apps/cli/Cargo.toml': '[package]\nname = "{{name}}"\n',
  '/repo/layers/languages/rust/apps/cli/src/main.rs': 'fn main() {}\n',
};

// The layer files with a workspace layer, whose root package links a library.
export const WORKSPACE_FILES: Readonly<Record<string, string>> = {
  ...LAYER_FILES,
  '/repo/layers/workspace/sync.json': JSON.stringify(
    manifestOf({
      description: 'A workspace.',
      requires: ['base', 'tooling'],
      starting: ['package.json'],
    }),
  ),
  '/repo/layers/workspace/package.json':
    '{ "name": "{{name}}", "dependencies": { "text": "link:.links/mrzli-jslib/text" } }',
};

export const BLOCK =
  "# project-template begin: the template's sync overwrites edits from here to the end line\n/tmp/\n# project-template end\n";

export type WorldEffects = CreateEffects &
  AddEffects &
  LayersEffects &
  UnfilledEffects &
  VerifyLayersEffects;

// Fake effects for the world, with what they did.
export function worldOf(world: World = {}) {
  const done: string[] = [];
  const captured: Step[] = [];
  const shown: string[] = [];
  const files = world.files ?? LAYER_FILES;
  // The files with those that the command wrote.
  const contents = new Map(Object.entries(files));
  const kinds = world.kinds ?? {};
  const stdout: Readonly<Record<string, string>> = {
    'git log of the layers': `${COMMIT}\n`,
    'list repositories': '[]',
    'list remotes': '',
    ...world.stdout,
  };
  const effects: WorldEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    writeText: (path, content) => {
      if (world.throwing?.includes(path) === true) {
        return Promise.reject(new Error(`cannot write ${path}`));
      }
      done.push(`write ${path}: ${content}`);
      contents.set(path, content);
      return Promise.resolve();
    },
    readText: (path) => Promise.resolve(contents.get(path)),
    readTemplateFile: (path) => {
      const content = files[path];
      return Promise.resolve(
        content === undefined
          ? undefined
          : { bytes: new TextEncoder().encode(content), mode: 0o755 },
      );
    },
    writeFile: (path, bytes, mode) => {
      const content = new TextDecoder().decode(bytes);
      done.push(`write ${path} ${mode.toString(8)}: ${content}`);
      contents.set(path, content);
      return Promise.resolve();
    },
    removeFile: (path) => {
      done.push(`remove ${path}`);
      return Promise.resolve();
    },
    removeFolder: (path) => {
      done.push(`remove folder ${path}`);
      return Promise.resolve();
    },
    makeLink: (path, target) => {
      done.push(`link ${path} ${target}`);
      return Promise.resolve();
    },
    listFiles: (folder) =>
      Promise.resolve(
        Object.keys(files)
          .filter((path) => path.startsWith(`${folder}/`))
          .map((path) => path.slice(folder.length + 1))
          .toSorted(),
      ),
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
      return Promise.resolve(world.ends?.[step.name] ?? { status: 0, problem: undefined });
    },
  };
  return { done, shown, captured, effects };
}
