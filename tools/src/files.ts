// Files as the template, a checkout and a committed tree give them: bytes and
// the mode that Git stores. Pure.

// A file: its bytes and its mode, 0o644 or 0o755, as normalMode gives it.
export interface TemplateFile {
  readonly bytes: Uint8Array;
  readonly mode: number;
}

// A file to write in a project, relative to it.
export interface ProjectFile extends TemplateFile {
  readonly path: string;
}

// The mode of a file as Git stores it, which keeps only whether the file is
// executable: 0o755 when any execute bit of mode is set, otherwise 0o644. The
// readers of the template, a checkout, a worktree and a committed tree use it,
// so that they agree whatever the umask.
export function normalMode(mode: number): number {
  return (mode & 0o111) === 0 ? 0o644 : 0o755;
}

// The text that the bytes encode in UTF-8, or undefined when they are not
// valid UTF-8.
export function decodeUtf8(bytes: Uint8Array): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

// Whether two byte arrays hold the same bytes.
export function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

// Compares two paths by their UTF-16 code units, for a stable order.
export function comparePaths(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
