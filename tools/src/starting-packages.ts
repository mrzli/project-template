import type { TemplateFile } from './files';
import { type Layers, RUST_LAYER, TYPESCRIPT_WORKSPACE_LAYER } from './layers';

// What add decides about the first package that a workspace layer starts, such
// as the languages/rust layer's program. Pure.

// Cargo's manifest file, at the root of the workspace and in each crate.
export const cargoManifest = 'Cargo.toml';

// A layer that starts a workspace with one package in it.
interface WorkspaceLayer {
  readonly layer: string;
  // The workspace's manifest at the project's root.
  readonly manifest: string;
  // The folder of the package that the layer starts.
  readonly packageFolder: string;
}

const workspaceLayers: readonly WorkspaceLayer[] = [
  { layer: RUST_LAYER, manifest: cargoManifest, packageFolder: 'apps/cli' },
  {
    layer: TYPESCRIPT_WORKSPACE_LAYER,
    manifest: 'package.json',
    packageFolder: 'libs/greeting',
  },
];

// A starting file that add leaves out.
export interface LeftOutFile {
  readonly path: string;
  // The project's own manifest that is the reason.
  readonly manifest: string;
}

// The starting files that add leaves out of starting, those of the layers
// added, by path: when the project has a root manifest of its own, the files of
// the package that the layer starts and the project lacks, since the package
// may be outside the project's own workspace. existing holds the project's
// files at the paths in starting.
export function leftOutStartingFiles(
  layers: Layers,
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
): LeftOutFile[] {
  return workspaceLayers
    .filter(({ manifest }) => existing.has(manifest))
    .flatMap(({ layer, manifest, packageFolder }) =>
      (layers.get(layer)?.manifest.starting ?? [])
        .filter(
          (path) =>
            path.startsWith(`${packageFolder}/`) && starting.has(path) && !existing.has(path),
        )
        .map((path) => ({ path, manifest })),
    );
}
