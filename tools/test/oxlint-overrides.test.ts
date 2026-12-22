import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { runCaptured } from '../src/bootstrap';

// The template relies on behavior that Oxlint does not document: the overrides
// of a configuration file are applied after those of the files it extends, so
// its own override wins where both match a file. Oxlint documents only that
// `extends` merges configurations and that the last one wins. Without this
// behavior, a project could not turn off a rule that .oxlintrc.base.json sets
// by path, such as `func-style` in `src/`. These tests run Oxlint itself, with
// the languages/typescript layer's base file, and fail when it changes.

const baseFile = '.oxlintrc.base.json';
const basePath = new URL(`../../layers/languages/typescript/${baseFile}`, import.meta.url).pathname;
const oxlint = new URL('../node_modules/.bin/oxlint', import.meta.url).pathname;

// Breaks `func-style`, and nothing else.
const functionExpression =
  'export const double = function (x: number): number { return x * 2; };\n';

// The same source in a lone package and in a monorepo's package.
const SOURCES = ['src/double.ts', 'libs/numbers/src/double.ts'] as const;

let folder = '';

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'oxlint-overrides-'));
  await cp(basePath, join(folder, baseFile));
  for (const source of SOURCES) {
    await mkdir(dirname(join(folder, source)), { recursive: true });
    await writeFile(join(folder, source), functionExpression);
  }
});

afterAll(async () => {
  if (folder !== '') {
    await rm(folder, { recursive: true, force: true });
  }
});

// What Oxlint reports for the sources, with a configuration file that extends
// the base file and adds the settings: its exit code and the files with a
// `func-style` finding, sorted.
async function lintWith(settings: Readonly<Record<string, unknown>>) {
  const config = join(folder, '.oxlintrc.json');
  await writeFile(config, JSON.stringify({ extends: [`./${baseFile}`], ...settings }));
  const end = await runCaptured(
    { name: 'oxlint', cwd: folder, argv: [oxlint, '--format', 'unix', ...SOURCES] },
    // The oxlint program finds Node through PATH.
    { PATH: Bun.env['PATH'] },
  );
  if (end.kind !== 'ended') {
    throw new Error(end.problem);
  }
  const lines = end.output.split('\n').filter((line) => line.includes('eslint(func-style)'));
  return {
    exitCode: end.exitCode,
    files: lines.map((line) => line.slice(0, line.indexOf(':'))).toSorted(),
  };
}

const everySource = SOURCES.toSorted();

describe('oxlint-overrides', () => {
  it('reports a rule that the base file sets by path', async () => {
    expect(await lintWith({})).toEqual({ exitCode: 1, files: everySource });
  });

  it("does not turn the rule off through the extending file's top-level rules", async () => {
    const actual = await lintWith({ rules: { 'func-style': 'off' } });
    expect(actual).toEqual({ exitCode: 1, files: everySource });
  });

  it("turns the rule off through the extending file's override for every file", async () => {
    const actual = await lintWith({
      overrides: [{ files: ['**'], rules: { 'func-style': 'off' } }],
    });
    expect(actual).toEqual({ exitCode: 0, files: [] });
  });

  it("turns the rule off through the extending file's override for one path", async () => {
    const actual = await lintWith({
      overrides: [{ files: ['libs/numbers/**'], rules: { 'func-style': 'off' } }],
    });
    expect(actual).toEqual({ exitCode: 1, files: ['src/double.ts'] });
  });
});
