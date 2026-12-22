import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Each kind of test is a project of its own, in a file beside this one,
    // such as vitest.unit.config.ts.
    projects: ['./vitest.*.config.ts'],
  },
});
