import { basename, dirname } from 'node:path';

import type { PathKind } from './effects';
import { MARKER_PATH } from './marker';
import type { Placeholders } from './project-files';

// The policy of bin/dev init: which targets it accepts, and what it sets up.
// Pure: run-init.ts runs the effects.

// The layers that init sets up, together.
export const INIT_LAYERS: readonly string[] = ['base', 'tooling'];

// The paths in a project whose existence makes init refuse, because the
// project has the template's tooling or a marker already.
export const TOOLING_PATHS = ['bin/dev', 'tools', MARKER_PATH] as const;

// What init finds out about the target before it writes anything.
export interface TargetFacts {
  // The target's absolute path.
  readonly path: string;
  readonly kind: PathKind;
  // Whether the target has a .git folder or file, so is a Git repository's
  // top folder.
  readonly hasGit: boolean;
  // Which of TOOLING_PATHS exist in the target.
  readonly existingToolingPaths: readonly string[];
}

// A project name that works in the package name <name>-tooling: lowercase
// letters, digits, and the dots, hyphens and underscores that npm allows
// inside, starting with a letter or digit.
const projectName = /^[a-z0-9][a-z0-9._-]*$/;

// The suffix that the package name adds to the project's name.
const packageSuffix = '-tooling';

// The longest package name that npm accepts.
const maxPackageNameLength = 214;

// The longest project name whose package name npm accepts.
const maxProjectNameLength = maxPackageNameLength - packageSuffix.length;

// The name that the template's {{name}} placeholder stands for: the target's
// folder name.
export function targetName(path: string): string {
  return basename(path);
}

// What the placeholders stand for in the target at path: its folder name,
// its owner's folder name, and the description given.
export function targetValues(path: string, description: string): Placeholders {
  return { name: targetName(path), owner: basename(dirname(path)), description };
}

// The usage problem with a description, or undefined when it is one line of
// text.
export function descriptionProblem(description: string): string | undefined {
  return description.trim() === '' || description.includes('\n')
    ? '--description needs one line of text.'
    : undefined;
}

// The problems that make init refuse the target, as lines to show: none when
// the target is acceptable. A target that is no folder has no further
// problems to report.
export function targetProblems(facts: TargetFacts): string[] {
  if (facts.kind !== 'folder') {
    return [`${facts.path} is not an existing folder`];
  }
  const name = targetName(facts.path);
  return [
    ...(projectName.test(name)
      ? []
      : [
          `The target's folder name must be lowercase letters, digits, dots, hyphens and underscores, starting with a letter or digit, because the package is named <folder>${packageSuffix}: ${name}`,
        ]),
    ...(name.length <= maxProjectNameLength
      ? []
      : [
          `The target's folder name must be at most ${String(maxProjectNameLength)} characters long, because npm allows at most ${String(maxPackageNameLength)} in the package name <folder>${packageSuffix}: ${name}`,
        ]),
    ...(facts.hasGit ? [] : [`${facts.path} is not a Git repository: it has no .git`]),
    ...facts.existingToolingPaths.map((path) => `${facts.path} has ${path} already`),
  ];
}
