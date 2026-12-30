import { dirname } from 'node:path';

import type { TemplateFile } from './files';
import { type Layers, RUST_LAYER, TYPESCRIPT_WORKSPACE_LAYER } from './layers';

// What add decides about the packages that a layer starts: the first one of a
// workspace layer, such as the languages/rust layer's program, and an app, such
// as the apps/browser-plain layer's page. Pure.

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
// added, by path, for one of two reasons:
// - The project has a root manifest of its own. Then add leaves out the package
//   that the layer starts, since it may be outside the project's own workspace.
// - The project has an app of its own. Then add leaves out each app with a
//   package.json that a layer starts, since a starting app is only there for a
//   project without one.
// existing holds the project's files at the paths in starting, which are never
// left out. ownApps lists the package.json files below the folders of the
// project's apps/, such as apps/shop/package.json.
export function leftOutStartingFiles(
  layers: Layers,
  starting: ReadonlyMap<string, TemplateFile>,
  existing: ReadonlyMap<string, TemplateFile>,
  ownApps: readonly string[],
): LeftOutFile[] {
  const lacked = [...starting.keys()].filter((path) => !existing.has(path));
  const [ownApp] = ownApps;
  return [
    ...workspaceLayers
      .filter(({ manifest }) => existing.has(manifest))
      .flatMap(({ layer, manifest, packageFolder }) =>
        filesIn(packageFolder, layers.get(layer)?.manifest.starting ?? [])
          .filter((path) => lacked.includes(path))
          .map((path) => ({ path, manifest })),
      ),
    ...(ownApp === undefined
      ? []
      : startingAppFolders(starting).flatMap((folder) =>
          filesIn(folder, lacked).map((path) => ({ path, manifest: ownApp })),
        )),
  ];
}

// The folders of the apps among the starting files: those directly in apps/
// that get a package.json, such as apps/web. The Rust layer's apps/cli is a
// crate, which has none.
function startingAppFolders(starting: ReadonlyMap<string, TemplateFile>): string[] {
  return [...starting.keys()]
    .filter((path) => /^apps\/[^/]+\/package\.json$/.test(path))
    .map((path) => dirname(path));
}

function filesIn(folder: string, paths: readonly string[]): string[] {
  return paths.filter((path) => path.startsWith(`${folder}/`));
}
