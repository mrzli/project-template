// Copied from mrzli/project-template by its sync. Edit it there.

// The oldest Bun that bin/dev accepts. The tools need the global Temporal,
// which Bun has since 1.4.0. The minimum is the version that the projects
// already use.
export const minimumBunVersion = '1.5.0';

// What to tell the person when a Bun of this version is too old for the tools,
// or undefined when it is not.
export function bunVersionProblemOrUndefined(version: string): string | undefined {
  return Bun.semver.order(version, minimumBunVersion) < 0
    ? `Bun must be version ${minimumBunVersion} or newer, got ${version}. ` +
        "Update it with the tool that installed it, such as 'bun upgrade' or mise."
    : undefined;
}
