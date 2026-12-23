// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { initRepository } from './temporary-repository';

// The entry point, src/dev.ts, run through bin/dev, and the order of its
// imports.

const sourceFolder = new URL('../src/', import.meta.url).pathname;
const devScript = resolve(sourceFolder, 'dev.ts');
const runDevScript = resolve(sourceFolder, 'run-dev.ts');
const binDev = new URL('../../bin/dev', import.meta.url).pathname;

// Archon reads the completion marker in the first 1,024 bytes of a command.
const markerWindow = 1024;

const transpiler = new Bun.Transpiler({ loader: 'ts' });

// A program in place of a project's: it prints which of these variables it got.
const printingProgram = `
export function runDev(input) {
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'DEV_PROBE']) {
    if (input.environment[name] !== undefined) {
      input.output.out(name);
    }
  }
  return Promise.resolve(0);
}
`;

// The file that a relative specifier names: a module, or a folder's index.ts.
function moduleFile(fromFile: string, specifier: string): string {
  const base = resolve(dirname(fromFile), specifier);
  return existsSync(`${base}.ts`) ? `${base}.ts` : resolve(base, 'index.ts');
}

// The modules that a module imports before it runs, its static imports, and
// theirs, as the specifiers that name packages and the paths of the tools'
// own modules.
async function staticImports(path: string, seen: Set<string> = new Set()): Promise<Set<string>> {
  if (seen.has(path)) {
    return seen;
  }
  seen.add(path);
  const imports = transpiler
    .scanImports((await readFile(path, 'utf8')).replace(/^#!.*\n/, ''))
    .filter(({ kind }) => kind === 'import-statement');
  for (const { path: specifier } of imports) {
    if (specifier.startsWith('.')) {
      await staticImports(moduleFile(path, specifier), seen);
    } else {
      seen.add(specifier);
    }
  }
  return seen;
}

describe('dev', () => {
  it('imports no package and not the program before it has installed the packages', async () => {
    const imported = [...(await staticImports(devScript))];
    expect(imported).toContain('node:path');
    expect(imported).not.toContain(runDevScript);
    expect(
      imported.filter((specifier) => !specifier.startsWith('node:') && !specifier.startsWith('/')),
    ).toEqual([]);
    // The same walk from run-dev.ts finds the package it uses.
    expect(await staticImports(runDevScript)).toContain('@mrzli-jslib/cli');
  });

  it('declares the completion request to Archon in the first bytes of bin/dev', async () => {
    const head = (await readFile(binDev, 'utf8')).slice(0, markerWindow);
    expect(head).toContain('# archon-completion: __complete\n');
  });

  it('answers the completion request through bin/dev', async () => {
    const child = Bun.spawn([binDev, '__complete', ''], { stdout: 'pipe', stderr: 'pipe' });
    const [stdout, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
    expect(code).toBe(0);
    expect(stdout.startsWith('words\n')).toBe(true);
  });

  it('passes the program an environment without the inherited repository variables', async () => {
    // A project with the real bin/dev, src/dev.ts and src/bootstrap/, and a
    // program that prints the variables it gets. The completion request needs
    // no installed packages.
    const project = await mkdtemp(join(tmpdir(), 'dev-'));
    try {
      await cp(binDev, join(project, 'bin/dev'));
      await cp(devScript, join(project, 'tools/src/dev.ts'));
      await cp(join(sourceFolder, 'bootstrap'), join(project, 'tools/src/bootstrap'), {
        recursive: true,
      });
      await writeFile(join(project, 'tools/src/run-dev.ts'), printingProgram);
      await initRepository(project, 'main', Bun.env);

      // GIT_DIR names no repository, so finding the checkout with it fails.
      const child = Bun.spawn([join(project, 'bin/dev'), '__complete', ''], {
        env: {
          ...Bun.env,
          GIT_DIR: join(project, 'no-repository'),
          GIT_WORK_TREE: project,
          DEV_PROBE: 'kept',
        },
        stdout: 'pipe',
        stderr: 'pipe',
      });
      const [stdout, stderr, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);

      expect(stderr).toBe('');
      expect(code).toBe(0);
      expect(stdout).toBe('DEV_PROBE\n');
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });
});
