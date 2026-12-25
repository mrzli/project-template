import { describe, expect, it } from 'bun:test';

import type { ProgramEnd, Step } from '../src/bootstrap';
import { runSteps, verifyProject, verifySteps } from '../src/verify';

const project = '/p/project';

// Fake effects that record the lines shown and end each step as ends says, by
// its name, or with success, with checks as the text of tools/checks.json.
function effectsOf(ends: Readonly<Record<string, ProgramEnd>> = {}, checks?: string) {
  const shown: string[] = [];
  const ran: string[] = [];
  return {
    shown,
    ran,
    effects: {
      out: (line: string) => {
        shown.push(`out: ${line}`);
      },
      err: (line: string) => {
        shown.push(`err: ${line}`);
      },
      runStep: (step: Step) => {
        ran.push(step.name);
        return Promise.resolve(ends[step.name] ?? { status: 0, problem: undefined });
      },
      readText: (path: string) =>
        Promise.resolve(path === `${project}/tools/checks.json` ? checks : undefined),
    },
  };
}

describe('verify', () => {
  describe('verifySteps()', () => {
    it("runs Git's whitespace checks, the format check, lint, the type check and the tests, then the layers' checks", () => {
      const layerCheck = {
        name: 'languages/rust: tests',
        cwd: project,
        argv: ['cargo', 'test'],
      } as const;
      const actual = verifySteps(project, '/runtime/bun', [layerCheck]);
      expect(actual.map(({ name, cwd, argv }) => [name, cwd, argv.join(' ')])).toEqual([
        ['git diff --check', project, 'git diff --check'],
        ['git diff --cached --check', project, 'git diff --cached --check'],
        ['format check', `${project}/tools`, `${project}/tools/node_modules/.bin/oxfmt --check`],
        [
          'lint',
          `${project}/tools`,
          `${project}/tools/node_modules/.bin/oxlint --deny-warnings --type-aware --report-unused-disable-directives-severity=error`,
        ],
        ['type check', `${project}/tools`, `${project}/tools/node_modules/.bin/tsc --noEmit`],
        [
          'tests',
          `${project}/tools`,
          '/runtime/bun test --conditions=@mrzli-jslib/source --timeout=60000',
        ],
        ['languages/rust: tests', project, 'cargo test'],
      ]);
    });
  });

  describe('verifyProject()', () => {
    it("runs the tooling's checks, then those of tools/checks.json", async () => {
      const checks = JSON.stringify({
        'languages/rust': [{ name: 'tests', folder: '.', command: ['cargo', 'test'] }],
      });
      const world = effectsOf({}, checks);
      expect(await verifyProject(project, '/runtime/bun', world.effects)).toBe(0);
      expect(world.ran.at(-2)).toBe('tests');
      expect(world.ran.at(-1)).toBe('languages/rust: tests');
    });

    it('runs nothing when tools/checks.json cannot be read', async () => {
      const world = effectsOf({}, undefined);
      expect(await verifyProject(project, '/runtime/bun', world.effects)).toBe(1);
      expect(world.ran).toEqual([]);
      expect(world.shown).toEqual([
        "err: tools/checks.json is missing. The template's sync makes it.",
      ]);
    });
  });

  describe('runSteps()', () => {
    const steps: readonly Step[] = [
      { name: 'one', cwd: project, argv: ['one'] },
      { name: 'two', cwd: project, argv: ['two'] },
      { name: 'three', cwd: project, argv: ['three'] },
    ];

    it('runs every step, naming each, and returns 0 when all succeed', async () => {
      const world = effectsOf();
      expect(await runSteps(steps, world.effects)).toBe(0);
      expect(world.ran).toEqual(['one', 'two', 'three']);
      expect(world.shown).toEqual(['out: == one', 'out: == two', 'out: == three']);
    });

    it('stops at the first step that fails and returns its status', async () => {
      const world = effectsOf({ two: { status: 3, problem: 'exit status 3' } });
      expect(await runSteps(steps, world.effects)).toBe(3);
      expect(world.ran).toEqual(['one', 'two']);
      expect(world.shown.at(-1)).toBe('err: two failed: exit status 3');
    });

    it('names no step when only one runs', async () => {
      const world = effectsOf();
      expect(await runSteps(steps.slice(0, 1), world.effects)).toBe(0);
      expect(world.shown).toEqual([]);
    });
  });
});
