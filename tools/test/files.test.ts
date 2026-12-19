import { describe, expect, it } from 'bun:test';

import { comparePaths, decodeUtf8, equalBytes, normalMode } from '../src/files';

describe('files', () => {
  describe('normalMode()', () => {
    it('keeps only whether any execute bit is set', () => {
      expect(normalMode(0o100644)).toBe(0o644);
      expect(normalMode(0o600)).toBe(0o644);
      expect(normalMode(0o100755)).toBe(0o755);
      expect(normalMode(0o700)).toBe(0o755);
      expect(normalMode(0o001)).toBe(0o755);
    });
  });

  describe('decodeUtf8()', () => {
    it('decodes UTF-8 and is undefined for other bytes', () => {
      expect(decodeUtf8(new TextEncoder().encode('naïve'))).toBe('naïve');
      expect(decodeUtf8(new Uint8Array([0xff, 0xfe]))).toBeUndefined();
    });
  });

  describe('equalBytes()', () => {
    it('compares the bytes and their number', () => {
      expect(equalBytes(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
      expect(equalBytes(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
      expect(equalBytes(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
    });
  });

  describe('comparePaths()', () => {
    it('orders by code units', () => {
      expect(['b', 'B', 'a'].toSorted(comparePaths)).toEqual(['B', 'a', 'b']);
      expect(comparePaths('a', 'a')).toBe(0);
    });
  });
});
