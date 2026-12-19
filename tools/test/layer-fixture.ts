import type { TemplateFile } from '../src/files';
import type { Layer, LayerManifest } from '../src/layers';

// Layers for the tests, built from texts.

// The UTF-8 bytes of a text.
export function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

// The text of UTF-8 bytes.
export function textOf(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

// A file of a text, with mode 0o644 unless given.
export function fileOf(text: string, mode = 0o644): TemplateFile {
  return { bytes: bytesOf(text), mode };
}

// A layer's manifest that lists nothing, with the parts given.
export function manifestOf(parts: Partial<LayerManifest> = {}): LayerManifest {
  return {
    description: 'A layer.',
    requires: [],
    owned: { files: [], folders: [] },
    starting: [],
    merged: { json: [], text: [] },
    ...parts,
  };
}

// A layer at path with the manifest's parts and the files' texts, by path.
export function layerOf(
  path: string,
  parts: Partial<LayerManifest>,
  files: Readonly<Record<string, string>>,
): Layer {
  return {
    path,
    manifest: manifestOf(parts),
    files: new Map(Object.entries(files).map(([file, text]) => [file, fileOf(text)])),
  };
}

// The layers by path.
export function layersOf(...layers: readonly Layer[]): ReadonlyMap<string, Layer> {
  return new Map(layers.map((layer) => [layer.path, layer]));
}
