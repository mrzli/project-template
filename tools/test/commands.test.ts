import { describe, expect, it } from 'bun:test';

import { help, read } from '@mrzli-jslib/cli';

import { devProgram } from '../src/commands';

describe('commands', () => {
  describe('devProgram', () => {
    it('lists every command in its help, with its summary', () => {
      const text = help(devProgram, []);
      for (const { name, summary } of devProgram.arguments.commands) {
        expect(text).toContain(`  ${name}`);
        expect(text).toContain(summary);
      }
    });

    it('reads verify without arguments', async () => {
      const result = await read(devProgram, ['verify']);
      expect(result.outcome).toBe('parsed');
    });

    it('refuses an argument to verify with exit code 2', async () => {
      const result = await read(devProgram, ['verify', 'extra']);
      expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
    });

    it('reads init with a path and a description', async () => {
      const result = await read(devProgram, ['init', '../app', '--description', 'An app.']);
      expect(result.outcome).toBe('parsed');
    });

    it('refuses init without a path, with two, or without a description with exit code 2', async () => {
      for (const words of [
        ['init', '--description', 'd'],
        ['init', 'a', 'b', '--description', 'd'],
        ['init', 'a'],
      ]) {
        const result = await read(devProgram, words);
        expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
      }
    });

    it('completes the commands on an empty word', async () => {
      expect(await read(devProgram, ['__complete', ''])).toEqual({
        outcome: 'completion',
        text: 'words\nverify\ninit\nsync\nupdate-deps\n',
      });
    });
  });
});
