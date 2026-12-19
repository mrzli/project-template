import { describe, expect, it } from 'bun:test';

import {
  hasOrigin,
  LIST_LIMIT,
  remoteUrl,
  repoCreateSteps,
  repositoryExists,
  repositoryName,
  repositoryNames,
} from '../src/repo';

describe('repo', () => {
  it('names the repository and its SSH address from the owner and the name', () => {
    expect(repositoryName('mrzli', 'app')).toBe('mrzli/app');
    expect(remoteUrl('mrzli', 'app')).toBe('git@github.com:mrzli/app.git');
  });

  describe('hasOrigin()', () => {
    it('finds origin among the remotes', () => {
      expect(hasOrigin('upstream\norigin\n')).toBe(true);
      expect(hasOrigin('')).toBe(false);
      expect(hasOrigin('origin2\n')).toBe(false);
    });
  });

  describe('repositoryNames()', () => {
    it('reads the names', () => {
      expect(repositoryNames('[{"name":"a"},{"name":"b"}]', 'o')).toEqual({
        kind: 'names',
        names: ['a', 'b'],
      });
    });

    it('refuses output that is no list of names, and a full listing', () => {
      expect(repositoryNames('x', 'o').kind).toBe('problem');
      expect(repositoryNames('{}', 'o').kind).toBe('problem');
      expect(repositoryNames('[{}]', 'o').kind).toBe('problem');
      const full = JSON.stringify(Array.from({ length: LIST_LIMIT }, () => ({ name: 'a' })));
      expect(repositoryNames(full, 'o').kind).toBe('problem');
    });
  });

  describe('repositoryExists()', () => {
    it('ignores the case of names', () => {
      expect(repositoryExists('App', ['app'])).toBe(true);
      expect(repositoryExists('app', ['other'])).toBe(false);
    });
  });

  describe('repoCreateSteps()', () => {
    it('creates the repository with the visibility and description and then adds origin', () => {
      const steps = repoCreateSteps('/p/o/app', 'o', 'app', 'private', 'An app.');
      expect(steps.create.argv).toEqual([
        'gh',
        'repo',
        'create',
        'o/app',
        '--private',
        '--description=An app.',
      ]);
      expect(steps.connect.argv).toEqual([
        'git',
        'remote',
        'add',
        'origin',
        'git@github.com:o/app.git',
      ]);
      expect(repoCreateSteps('/p/o/app', 'o', 'app', 'public', 'd').create.argv).toContain(
        '--public',
      );
    });
  });
});
