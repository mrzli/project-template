import { basename } from 'node:path';

import { isRecord } from './bootstrap';
import { decodeUtf8 } from './files';
import { layerFilePath, type Layers } from './layers';

// The versions of npm packages that the layers pin, in each package.json of
// theirs. Several layers may name one package, since each layer's package.json
// is complete by itself, so the template has one version of each package: the
// check refuses two, and update-deps moves every place at once. Pure.

// The fields of a package.json that pin versions. catalog holds the versions
// that a Bun workspace's packages share, at the top level of its root
// package.json.
const versionFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'catalog',
] as const;

// Package names and their version specs.
export type Versions = Readonly<Record<string, string>>;

// Whether a version spec names a version from the registry, such as 1.2.3 or
// ^1.2.3, and not a link, a workspace, a catalog, an alias, a tag or a Git
// address.
export function isRegistrySpec(spec: string): boolean {
  return /^[~^]?\d+(\.\d+){0,2}([-+][0-9A-Za-z.+-]+)?$/.test(spec);
}

// A package.json of a layer.
export interface LayerPackage {
  readonly layer: string;
  // Its path in a project.
  readonly path: string;
  readonly text: string;
}

// The layers' package.json files.
export function layerPackages(layers: Layers): LayerPackage[] {
  return [...layers.values()].flatMap((layer) =>
    [...layer.files]
      .filter(([path]) => basename(path) === 'package.json')
      .map(([path, { bytes }]) => ({
        layer: layer.path,
        path,
        text: decodeUtf8(bytes) ?? '',
      })),
  );
}

// One version that a package.json pins.
export interface Pin {
  readonly name: string;
  readonly version: string;
  // Where it is, such as layers/tooling/tools/package.json (devDependencies).
  readonly place: string;
}

// The registry versions that a layer's package.json pins, or the problem with
// it.
function layerPins({ layer, path, text }: LayerPackage): Pin[] | string {
  return packagePins(text, layerFilePath(layer, path));
}

// The registry versions that the text of a package.json pins, or the problem
// with it. label says which file it is. Bun also takes catalogs in other
// places, which are a problem, so that no version is left out unnoticed.
export function packagePins(text: string, label: string): Pin[] | string {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return `${label} is not valid JSON`;
  }
  if (!isRecord(json)) {
    return `${label} is not a JSON object`;
  }
  const { workspaces } = json;
  if (
    'catalogs' in json ||
    (isRecord(workspaces) && ('catalog' in workspaces || 'catalogs' in workspaces))
  ) {
    return `${label} has a catalog that is not the top-level catalog, the only one the template reads`;
  }
  const pins: Pin[] = [];
  for (const field of versionFields) {
    const entries = json[field] ?? {};
    if (!isRecord(entries)) {
      return `${label} has a ${field} that is not an object`;
    }
    for (const [name, version] of Object.entries(entries)) {
      if (typeof version !== 'string') {
        return `${label} has a ${field} entry ${name} that is not text`;
      }
      if (isRegistrySpec(version)) {
        pins.push({ name, version, place: `${label} (${field})` });
      }
    }
  }
  return pins;
}

// The problems with the versions that the layers pin, as lines to show: a
// package.json that cannot be read, and a package with two versions.
export function versionProblems(layers: Layers): string[] {
  const read = layerPackages(layers).map(layerPins);
  const pins = read.filter((found) => typeof found !== 'string').flat();
  const names = [...new Set(pins.map(({ name }) => name))].toSorted();
  return [
    ...read.filter((found) => typeof found === 'string'),
    ...names.flatMap((name) => {
      const places = pins.filter((pin) => pin.name === name);
      return new Set(places.map(({ version }) => version)).size === 1
        ? []
        : [
            `The layers pin different versions of ${name}: ${places.map(({ version, place }) => `${version} in ${place}`).join(', ')}`,
          ];
    }),
  ];
}

// The one registry version of each package that the layers pin, by name, for
// layers without versionProblems.
export function layerVersions(layers: Layers): Versions {
  const pins = layerPackages(layers)
    .map(layerPins)
    .filter((found) => typeof found !== 'string')
    .flat();
  return Object.fromEntries(
    pins
      .map(({ name, version }) => [name, version] as const)
      .toSorted(([left], [right]) => (left < right ? -1 : 1)),
  );
}

// The text of a package.json with the versions given, by name, wherever it
// pins one of those packages to a registry version, written with two spaces
// and a final newline, in the file's key order. The text itself when it pins
// none of them to another version, or is not a JSON object.
export function withVersions(text: string, versions: Versions): string {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return text;
  }
  if (!isRecord(json)) {
    return text;
  }
  const moved: Record<string, unknown> = {};
  for (const field of versionFields) {
    const entries = json[field];
    if (isRecord(entries)) {
      moved[field] = Object.fromEntries(
        Object.entries(entries).map(([name, version]) => [
          name,
          typeof version === 'string' && isRegistrySpec(version)
            ? (versions[name] ?? version)
            : version,
        ]),
      );
    }
  }
  const changed = JSON.stringify({ ...json, ...moved });
  return changed === JSON.stringify(json)
    ? text
    : `${JSON.stringify({ ...json, ...moved }, undefined, 2)}\n`;
}
