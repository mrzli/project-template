import { describe, expect, it } from 'bun:test';

import { markerLayers, markerState, markerText, markerUpdate, readMarker } from '../src/marker';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';
const OTHER = 'fedcba9876543210fedcba9876543210fedcba98';

const marker = { commit: COMMIT, layers: ['base', 'tooling'] };

describe('marker', () => {
  describe('markerText()', () => {
    it('writes the commit and the layers as JSON with a final newline', () => {
      expect(markerText(marker)).toBe(
        `{\n  "commit": "${COMMIT}",\n  "layers": [\n    "base",\n    "tooling"\n  ]\n}\n`,
      );
    });
  });

  describe('readMarker()', () => {
    it('reads what markerText wrote', () => {
      expect(readMarker(markerText(marker))).toEqual(marker);
    });

    it('is undefined for text that is not a marker', () => {
      expect(readMarker('')).toBeUndefined();
      expect(readMarker('[]')).toBeUndefined();
      expect(readMarker(`{ "commit": "${COMMIT}" }`)).toBeUndefined();
      expect(readMarker('{ "commit": "abc", "layers": [] }')).toBeUndefined();
      expect(readMarker(`{ "commit": "${COMMIT}", "layers": ["base", 1] }`)).toBeUndefined();
      expect(readMarker(`{ "commit": "${COMMIT}", "layers": [""] }`)).toBeUndefined();
    });
  });

  describe('markerState()', () => {
    it('reads the marker, and notes an old marker beside it', () => {
      expect(markerState(markerText(marker), undefined)).toEqual({
        kind: 'marker',
        marker,
        old: false,
      });
      expect(markerState(markerText(marker), '{}')).toEqual({ kind: 'marker', marker, old: true });
    });

    it('finds only the old marker, no marker, or an invalid one', () => {
      expect(markerState(undefined, 'anything')).toEqual({ kind: 'old' });
      expect(markerState(undefined, undefined)).toEqual({ kind: 'missing' });
      expect(markerState('nope', undefined)).toEqual({ kind: 'invalid' });
    });
  });

  describe('markerLayers()', () => {
    it('is the marker layers, or the tooling layer without the new marker', () => {
      expect(markerLayers({ kind: 'marker', marker, old: false })).toEqual(['base', 'tooling']);
      expect(markerLayers({ kind: 'old' })).toEqual(['tooling']);
      expect(markerLayers({ kind: 'missing' })).toEqual(['tooling']);
      expect(markerLayers({ kind: 'invalid' })).toBeUndefined();
    });
  });

  describe('markerUpdate()', () => {
    it('moves a marker behind the commit of a sync, and not for a check', () => {
      const state = { kind: 'marker', marker: { ...marker, commit: OTHER }, old: false } as const;
      expect(markerUpdate(state, COMMIT)).toEqual({ write: 'update', removeOld: false });
      expect(markerUpdate(state, undefined)).toEqual({ write: 'none', removeOld: false });
      expect(markerUpdate({ ...state, marker }, COMMIT)).toEqual({
        write: 'none',
        removeOld: false,
      });
    });

    it('replaces the old marker, and removes one beside the new', () => {
      expect(markerUpdate({ kind: 'old' }, undefined)).toEqual({ write: 'add', removeOld: true });
      expect(markerUpdate({ kind: 'marker', marker, old: true }, COMMIT)).toEqual({
        write: 'none',
        removeOld: true,
      });
    });

    it('adds a missing marker', () => {
      expect(markerUpdate({ kind: 'missing' }, COMMIT)).toEqual({
        write: 'add',
        removeOld: false,
      });
    });
  });
});
