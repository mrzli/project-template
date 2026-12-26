// Copied from mrzli/project-template by its sync. Edit it there.
import { dirname, resolve } from 'node:path';

import { readText, runStepCaptured } from '../bootstrap';
import { runImports } from './run-imports';

// The program behind the check of imports of the tooling layer in
// tools/checks.json: bun tools/src/imports/main.ts. This is the only module
// here that reads process state, which it reads once and passes down.

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const environment = process.env;

process.exitCode = await runImports(resolve(dirname(import.meta.path), '../../..'), {
  out: (line) => {
    console.log(line);
  },
  err: (line) => {
    console.error(line);
  },
  readText,
  runStepCaptured: (step) => runStepCaptured(step, environment),
});
