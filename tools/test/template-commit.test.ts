import { describe, expect, it } from 'bun:test';

import type { Step } from '../src/bootstrap';
import { changesProblem, parseCommit, readTemplateCommit } from '../src/template-commit';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';

describe('template-commit', () => {
  describe('changesProblem()', () => {
    it('is undefined for no changes', () => {
      expect(changesProblem('', 'Changed')).toBeUndefined();
      expect(changesProblem('\n', 'Changed')).toBeUndefined();
    });

    it('lists the changes under the message', () => {
      expect(changesProblem(' D tools/a.ts\n?? bin/dev\n', 'Changed')).toBe(
        'Changed:\n   D tools/a.ts\n  ?? bin/dev',
      );
    });
  });

  describe('parseCommit()', () => {
    it('reads a full commit hash with its newline', () => {
      expect(parseCommit(`${COMMIT}\n`)).toBe(COMMIT);
    });

    it('is undefined for anything else', () => {
      expect(parseCommit('')).toBeUndefined();
      expect(parseCommit('abc123')).toBeUndefined();
      expect(parseCommit('HEAD')).toBeUndefined();
    });
  });

  describe('readTemplateCommit()', () => {
    function effectsOf(stdout: Readonly<Record<string, string>>, failing: readonly string[] = []) {
      return {
        runStepCaptured: (step: Step) =>
          Promise.resolve({
            problem: failing.includes(step.name) ? `${step.name} failed` : undefined,
            stdout: stdout[step.name] ?? '',
          }),
      };
    }

    it('is the newest commit that changed the layers when it is clean', async () => {
      const steps: string[] = [];
      const effects = effectsOf({ 'git log of the layers': `${COMMIT}\n` });
      const actual = await readTemplateCommit('/repo', 'sync', {
        runStepCaptured: (step) => {
          steps.push(step.argv.join(' '));
          return effects.runStepCaptured(step);
        },
      });
      expect(actual).toEqual({ kind: 'commit', commit: COMMIT });
      expect(steps).toContain('git log -1 --format=%H -- layers/');
    });

    it('refuses changes in the layers, naming who copies it', async () => {
      const actual = await readTemplateCommit(
        '/repo',
        'sync',
        effectsOf({ 'git status of the layers': '!! layers/x\n' }),
      );
      expect(actual.kind).toBe('problem');
      expect(JSON.stringify(actual)).toContain('what sync copies');
    });

    it('reports a failed Git step', async () => {
      expect(
        await readTemplateCommit('/repo', 'sync', effectsOf({}, ['git status of the layers'])),
      ).toEqual({ kind: 'problem', message: 'git status of the layers failed' });
      expect(await readTemplateCommit('/repo', 'sync', effectsOf({}))).toEqual({
        kind: 'problem',
        message: 'No commit of this repository changed layers/',
      });
    });
  });
});
