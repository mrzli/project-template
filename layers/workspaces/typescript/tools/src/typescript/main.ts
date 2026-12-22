// Copied from mrzli/project-template by its sync. Edit it there.
import { realpath } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';

import { linkEffects, readText, runInherited, runStepCaptured } from '../bootstrap';
import { runTypeScript } from './run-typescript';

// The program behind the checks of the workspaces/typescript layer in
// tools/checks.json: bun tools/src/typescript/main.ts <command>. This is the
// only module here that reads process state, which it reads once and passes
// down. It is a program of its own, not a command of bin/dev, whose commands
// are the project's.

// The processors that one type check is given, so that the checks side by side
// do not slow each other down, since the compiler runs in several threads.
const processorsPerTypeCheck = 2;

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const environment = process.env;

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const words = process.argv.slice(2);

process.exitCode = await runTypeScript(
  words,
  {
    // The compiler gives real paths, so the project's folder is one too.
    projectFolder: await realpath(resolve(dirname(import.meta.path), '../../..')),
    bun: process.execPath,
    typeChecksAtOnce: Math.max(1, Math.floor(availableParallelism() / processorsPerTypeCheck)),
  },
  {
    out: (line) => {
      console.log(line);
    },
    err: (line) => {
      console.error(line);
    },
    link: linkEffects,
    readText,
    runStep: (step) => runInherited(step, environment, undefined),
    runStepCaptured: (step) => runStepCaptured(step, environment),
  },
);
