import { describe, expect, it } from 'vitest';

import { greet } from '../../src/greeting';

describe('greeting', () => {
  describe('greet()', () => {
    it('greets the person by name', () => {
      const actual = greet('Ada');
      expect(actual).toBe('Hello, Ada!');
    });
  });
});
