import { basename, dirname } from 'node:path';

import type { TemplateFile } from './files';
import { type Layers, missingRequirements, unknownLayers } from './layers';
import type { Placeholders } from './project-files';

// What the commands that make or change a project take from the words they are
// given: the project's name and owner from its path, its description, and the
// list of layers. Pure.

// A project name that works in the package name <name>-tooling: lowercase
// letters, digits, and the dots, hyphens and underscores that npm allows
// inside, starting with a letter or digit.
const projectName = /^[a-z0-9][a-z0-9._-]*$/;

// A project name that no package takes, such as .meta: the same, and it may
// also start with a dot.
const unpackagedName = /^\.?[a-z0-9][a-z0-9._-]*$/;

// The suffix that the package name adds to the project's name.
const packageSuffix = '-tooling';

// The longest package name that npm accepts.
const maxPackageNameLength = 214;

// The longest project name whose package name npm accepts.
const maxProjectNameLength = maxPackageNameLength - packageSuffix.length;

// The name that the template's {{name}} placeholder stands for: the project's
// folder name, which is also its repository's name.
export function targetName(path: string): string {
  return basename(path);
}

// The owner that {{owner}} stands for: the name of the folder above the
// project's, which is also its GitHub owner.
export function targetOwner(path: string): string {
  return basename(dirname(path));
}

// What the placeholders stand for in the project at path: its folder name,
// its owner's folder name, and the description given.
export function targetValues(path: string, description: string): Placeholders {
  return { name: targetName(path), owner: targetOwner(path), description };
}

// The usage problem with a description, or undefined when it is one line of
// text.
export function descriptionProblem(description: string): string | undefined {
  return description.trim() === '' || description.includes('\n')
    ? '--description needs one line of text.'
    : undefined;
}

// The problems with a project's path that create finds, as lines to show: none
// when it has an owner folder, and its folder name works as a repository name
// and in the package name <name>-tooling.
export function pathProblems(path: string): string[] {
  return [...ownerProblems(path), ...nameProblems(targetName(path), true)];
}

// The problems with a project's path having no owner folder, as lines to show.
export function ownerProblems(path: string): string[] {
  return targetOwner(path) === '' ? [`${path} has no owner folder above it`] : [];
}

// The problems with a project's folder name, as lines to show: none when it
// works as a repository name and, when a package takes the name (takesPackage,
// as takesPackageName says), in the package name <name>-tooling. Without a
// package, the name may also start with a dot, as .meta does.
export function nameProblems(name: string, takesPackage: boolean): string[] {
  return takesPackage ? packageNameProblems(name) : unpackagedNameProblems(name);
}

// Whether one of the starting files that the project lacks is a package.json
// that takes the project's name, which must then fit npm's package name.
export function takesPackageName(
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
): boolean {
  return [...starting].some(
    ([path, { bytes }]) =>
      basename(path) === 'package.json' &&
      !existing.has(path) &&
      new TextDecoder().decode(bytes).includes('{{name}}'),
  );
}

function packageNameProblems(name: string): string[] {
  return [
    ...(projectName.test(name)
      ? []
      : [
          `The project's folder name must be lowercase letters, digits, dots, hyphens and underscores, starting with a letter or digit, because the package is named <folder>${packageSuffix}: ${name}`,
        ]),
    ...(name.length <= maxProjectNameLength
      ? []
      : [
          `The project's folder name must be at most ${String(maxProjectNameLength)} characters long, because npm allows at most ${String(maxPackageNameLength)} in the package name <folder>${packageSuffix}: ${name}`,
        ]),
  ];
}

function unpackagedNameProblems(name: string): string[] {
  return unpackagedName.test(name)
    ? []
    : [
        `The project's folder name must be lowercase letters, digits, dots, hyphens and underscores, starting with a letter, digit or dot: ${name}`,
      ];
}

export const LAYER_LIST_KINDS = ['layers', 'problem'] as const;
export type LayerListKind = (typeof LAYER_LIST_KINDS)[number];

export interface LayerListBase {
  readonly kind: LayerListKind;
}

export interface LayerListLayers extends LayerListBase {
  readonly kind: 'layers';
  // The layer paths, in the order given, each once.
  readonly names: readonly string[];
}

export interface LayerListProblem extends LayerListBase {
  readonly kind: 'problem';
  readonly message: string;
}

// A list of layers that was read, or why it cannot be.
export type LayerList = LayerListLayers | LayerListProblem;

// The layers of a comma-separated list of layer paths, such as
// base,tooling,languages/rust. It refuses an empty item, a repeated layer and
// a list with no layer.
export function parseLayerList(text: string): LayerList {
  const names = text.split(',').map((name) => name.trim());
  if (names.some((name) => name === '')) {
    return { kind: 'problem', message: 'The list of layers has an empty item.' };
  }
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  return repeated === undefined
    ? { kind: 'layers', names }
    : { kind: 'problem', message: `The list of layers names ${repeated} twice.` };
}

// The problems with the layers given, as lines to show: a name that is no
// layer of the template, and a layer given whose requirements the layers in
// all lack. all holds the given layers and the layers that the project has
// already. what names where the layers came from, such as "--layers".
export function layerListProblems(
  layers: Layers,
  given: readonly string[],
  all: readonly string[],
  what: string,
): string[] {
  const unknown = unknownLayers(layers, given);
  if (unknown.length > 0) {
    return unknown.map((name) => `${name} is no layer of the template (${what})`);
  }
  return missingRequirements(layers, all)
    .filter(({ layer }) => given.includes(layer))
    .flatMap(({ layer, missing }) =>
      missing.map((required) => `${layer} requires the layer ${required}, which ${what} lacks`),
    );
}
