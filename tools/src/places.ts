// What the commands that write projects take from the process, which src/dev.ts
// read. Types only.

export interface CommandPlaces {
  // The checkout of this repository that runs, the main one or a worktree.
  readonly repositoryFolder: string;
  // The folder that relative paths in the arguments start from.
  readonly workingFolder: string;
  // The path of the Bun that runs bin/dev.
  readonly bun: string;
}
