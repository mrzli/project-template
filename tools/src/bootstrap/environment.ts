// Copied from mrzli/project-template by its sync. Edit it there.
import type { Environment } from './steps';

// The environment without the variables in names.
export function withoutVariables(environment: Environment, names: readonly string[]): Environment {
  const removed = new Set(names);
  return Object.fromEntries(Object.entries(environment).filter(([name]) => !removed.has(name)));
}
