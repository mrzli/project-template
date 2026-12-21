import { basename } from 'node:path';

import type { TemplateFile } from './files';
import { type Layers, RUST_LAYER } from './layers';

// What add decides about the starting files of the languages/rust layer, which
// are together one Cargo workspace: its root Cargo.toml and its first program.
// Pure.

// Cargo's manifest file, at the root of the workspace and in each crate.
const cargoManifest = 'Cargo.toml';

// The starting files that add leaves out of starting, those of the layers
// added, by path: when the project has a root Cargo.toml of its own, the Rust
// layer's other starting files that the project lacks, since its first program
// would be outside the project's own workspace. existing holds the project's
// files at the paths in starting.
export function leftOutStartingFiles(
  layers: Layers,
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
): string[] {
  if (!existing.has(cargoManifest)) {
    return [];
  }
  const workspace = layers.get(RUST_LAYER)?.manifest.starting ?? [];
  return workspace.filter((path) => starting.has(path) && !existing.has(path));
}

// Whether one of the starting files that the project lacks is a Cargo.toml
// that takes the project's name, which must then be one that Cargo accepts.
export function takesCargoName(
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
): boolean {
  return [...starting].some(
    ([path, { bytes }]) =>
      basename(path) === cargoManifest &&
      !existing.has(path) &&
      new TextDecoder().decode(bytes).includes('{{name}}'),
  );
}
