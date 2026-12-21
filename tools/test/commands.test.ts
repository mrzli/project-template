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

    it('reads verify-layers without arguments and refuses one', async () => {
      expect((await read(devProgram, ['verify-layers'])).outcome).toBe('parsed');
      const result = await read(devProgram, ['verify-layers', 'languages/rust']);
      expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
    });

    it('reads create with a path, layers, a description and a visibility for --repo', async () => {
      const words = ['create', '../o/app', '--layers', 'base,tooling', '--description', 'An app.'];
      expect((await read(devProgram, words)).outcome).toBe('parsed');
      expect((await read(devProgram, [...words, '--repo', 'private'])).outcome).toBe('parsed');
    });

    it('refuses create without a path, layers or a description, and a bad visibility, with exit code 2', async () => {
      for (const words of [
        ['create', '--layers', 'base', '--description', 'd'],
        ['create', 'a', '--description', 'd'],
        ['create', 'a', '--layers', 'base'],
        ['create', 'a', '--layers', 'base', '--description', 'd', '--repo', 'secret'],
        ['create', 'a', '--layers', 'base', '--description', 'd', '--push'],
      ]) {
        const result = await read(devProgram, words);
        expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
      }
    });

    it('reads repo create with a path, a visibility and a description', async () => {
      const words = ['repo', 'create', 'a', '--visibility', 'public', '--description', 'd'];
      expect((await read(devProgram, words)).outcome).toBe('parsed');
      const result = await read(devProgram, ['repo', 'create', 'a', '--description', 'd']);
      expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
    });

    it('reads add with a path and layers, layers and unfilled', async () => {
      expect((await read(devProgram, ['add', 'a', 'base,tooling'])).outcome).toBe('parsed');
      expect((await read(devProgram, ['layers'])).outcome).toBe('parsed');
      expect((await read(devProgram, ['unfilled', 'a'])).outcome).toBe('parsed');
      for (const words of [['add', 'a'], ['layers', 'x'], ['unfilled']]) {
        const result = await read(devProgram, words);
        expect(result.outcome === 'error' ? result.exitCode : undefined).toBe(2);
      }
    });

    it('completes the commands on an empty word', async () => {
      expect(await read(devProgram, ['__complete', ''])).toEqual({
        outcome: 'completion',
        text: 'words\nverify\nverify-layers\ncreate\nrepo\nadd\nlayers\nunfilled\nsync\nupdate-deps\n',
      });
    });
  });
});
