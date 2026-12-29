// Copied from mrzli/project-template by its sync. Edit it there.
// How the problems of the pages compare with what a test expects.

// The problems that match none of the patterns that the test expects.
export function unexpectedProblems(
  problems: readonly string[],
  expected: readonly RegExp[],
): readonly string[] {
  return problems.filter((problem) => !expected.some((pattern) => matches(problem, pattern)));
}

// The patterns that no problem matches.
export function missingProblems(
  problems: readonly string[],
  expected: readonly RegExp[],
): readonly RegExp[] {
  return expected.filter((pattern) => !problems.some((problem) => matches(problem, pattern)));
}

function matches(problem: string, pattern: RegExp): boolean {
  // Not pattern.test(), which starts where the last match of a g pattern ended.
  return problem.search(pattern) !== -1;
}
