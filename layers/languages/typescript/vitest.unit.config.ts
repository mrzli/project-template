// Copied from mrzli/project-template by its sync. Edit it there.
import { configDefaults, defineProject } from 'vitest/config';

// The unit tests of every package, which run in Node.
export default defineProject({
  ssr: {
    resolve: {
      // Linked @mrzli-jslib/* libraries are read from their source. Vitest
      // adds this condition to its default ones.
      conditions: ['@mrzli-jslib/source'],
    },
  },
  test: {
    name: 'unit',
    environment: 'node',
    include: ['**/test/unit/**/*.test.ts'],
    exclude: [
      ...configDefaults.exclude,
      // Vitest follows symbolic links, so it would also find the linked
      // libraries' tests.
      '**/.links/**',
      // Other checkouts of the project, and temporary files.
      '.claude/worktrees/**',
      '.scratch/temp/**',
    ],
    // In milliseconds. While other checks keep every processor busy, a correct
    // test or hook can take longer than Vitest's defaults of 5 and 10 seconds.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
