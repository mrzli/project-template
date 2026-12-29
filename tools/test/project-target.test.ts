import { describe, expect, it } from 'bun:test';

import {
  descriptionProblem,
  layerListProblems,
  nameProblems,
  ownerProblems,
  parseLayerList,
  pathProblems,
  targetName,
  targetOwner,
  targetValues,
} from '../src/project-target';
import { layerOf, layersOf } from './layer-fixture';

const layers = layersOf(
  layerOf('base', {}, {}),
  layerOf('tooling', { requires: ['base'] }, {}),
  layerOf('languages/rust', { requires: ['base', 'tooling'] }, {}),
);

describe('project-target', () => {
  describe('targetValues()', () => {
    it("takes the name from the folder, the owner from the folder above, and the description's text", () => {
      expect(targetValues('/home/me/projects/mrzli/my-app', 'An app.')).toEqual({
        name: 'my-app',
        owner: 'mrzli',
        description: 'An app.',
      });
      expect(targetName('/a/b/c')).toBe('c');
      expect(targetOwner('/a/b/c')).toBe('b');
    });
  });

  describe('descriptionProblem()', () => {
    it('accepts one line and refuses blank text and several lines', () => {
      expect(descriptionProblem('One line.')).toBeUndefined();
      expect(descriptionProblem(' ')).toBe('--description needs one line of text.');
      expect(descriptionProblem('a\nb')).toBe('--description needs one line of text.');
    });
  });

  describe('pathProblems()', () => {
    it('accepts a name that fits npm and an owner folder', () => {
      expect(pathProblems('/p/owner/my-app.v2_x')).toEqual([]);
    });

    it('refuses a name with capitals, a leading hyphen, or more than 206 characters', () => {
      expect(pathProblems('/p/owner/MyApp')).toHaveLength(1);
      expect(pathProblems('/p/owner/-app')).toHaveLength(1);
      expect(pathProblems(`/p/owner/${'a'.repeat(207)}`)).toHaveLength(1);
      expect(pathProblems(`/p/owner/${'a'.repeat(206)}`)).toEqual([]);
    });

    it('refuses a leading dot, which the package name <name>-tooling cannot have', () => {
      expect(pathProblems('/p/owner/.meta')).toHaveLength(1);
    });

    it('refuses a path with no owner folder', () => {
      expect(pathProblems('/app')).toEqual(['/app has no owner folder above it']);
    });
  });

  describe('ownerProblems()', () => {
    it('names a path with no owner folder', () => {
      expect(ownerProblems('/app')).toEqual(['/app has no owner folder above it']);
      expect(ownerProblems('/p/owner/app')).toEqual([]);
    });
  });

  describe('nameProblems()', () => {
    it('allows a leading dot only when no package takes the name', () => {
      expect(nameProblems('.meta', false)).toEqual([]);
      expect(nameProblems('.meta', true)).toHaveLength(1);
    });

    it('refuses capitals and a leading hyphen either way, and a long name only with a package', () => {
      expect(nameProblems('MyApp', false)).toHaveLength(1);
      expect(nameProblems('-app', false)).toHaveLength(1);
      expect(nameProblems('..app', false)).toHaveLength(1);
      expect(nameProblems('a'.repeat(300), false)).toEqual([]);
      expect(nameProblems('a'.repeat(300), true)).toHaveLength(1);
    });
  });

  describe('parseLayerList()', () => {
    it('reads comma-separated layer paths in order', () => {
      expect(parseLayerList('base, tooling,languages/rust')).toEqual({
        kind: 'layers',
        names: ['base', 'tooling', 'languages/rust'],
      });
    });

    it('refuses an empty item and a repeated layer', () => {
      expect(parseLayerList('base,')).toEqual({
        kind: 'problem',
        message: 'The list of layers has an empty item.',
      });
      expect(parseLayerList('base,base')).toEqual({
        kind: 'problem',
        message: 'The list of layers names base twice.',
      });
    });
  });

  describe('layerListProblems()', () => {
    it('accepts a list that names every required layer', () => {
      const names = ['base', 'tooling', 'languages/rust'];
      expect(layerListProblems(layers, names, names, '--layers')).toEqual([]);
    });

    it('names each required layer that the list lacks', () => {
      expect(layerListProblems(layers, ['languages/rust'], ['languages/rust'], '--layers')).toEqual(
        [
          'languages/rust requires the layer base, which --layers lacks',
          'languages/rust requires the layer tooling, which --layers lacks',
        ],
      );
    });

    it('names a layer that the template lacks', () => {
      expect(layerListProblems(layers, ['nothing'], ['nothing'], '--layers')).toEqual([
        'nothing is no layer of the template (--layers)',
      ]);
    });

    it('names once each two layers that start the same files, the project has among them', () => {
      const starts = { starting: ['a', 'b'] };
      const alternatives = layersOf(layerOf('plain', starts, {}), layerOf('react', starts, {}));
      expect(layerListProblems(alternatives, ['react'], ['plain', 'react'], 'the list')).toEqual([
        'plain and react start the same files, so a project takes only one of them (the list)',
      ]);
    });

    it('counts the layers that the project has, and checks only the layers given', () => {
      expect(layerListProblems(layers, ['tooling'], ['tooling'], 'x')).toHaveLength(1);
      expect(layerListProblems(layers, ['tooling'], ['base', 'tooling'], 'x')).toEqual([]);
      expect(layerListProblems(layers, ['base'], ['tooling', 'base'], 'x')).toEqual([]);
    });
  });
});
