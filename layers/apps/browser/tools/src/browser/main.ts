// Copied from mrzli/project-template by its sync. Edit it there.
import { realpath } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { readText, runInherited, runStepCaptured } from '../bootstrap';
import { freePort, isPortTaken } from './free-port';
import { runBrowser } from './run-browser';
import { runStoppable } from './run-stoppable';

// The program behind the checks of the apps/browser layer in tools/checks.json,
// and the server that agents look at a page with, unless the project names its
// own: bun tools/src/browser/main.ts <command>. This is the only module here that
// reads process state, which it reads once and passes down. It is a program of
// its own, not a command of bin/dev, whose commands are the project's.

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const environment = process.env;

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const words = process.argv.slice(2);

process.exitCode = await runBrowser(
  words,
  await realpath(resolve(dirname(import.meta.path), '../../..')),
  {
    out: (line) => {
      console.log(line);
    },
    err: (line) => {
      console.error(line);
    },
    readText,
    freePort,
    isPortTaken,
    runStep: (step, variables) => runInherited(step, { ...environment, ...variables }, undefined),
    runStoppable: (step) => runStoppable(step, environment, process),
    runStepCaptured: (step) => runStepCaptured(step, environment),
  },
);
