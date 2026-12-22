// Copied from mrzli/project-template by its sync. Edit it there.
import { normalize } from 'node:path';

import { exitCodeOf, type InheritedEnd, type Step } from '../bootstrap';
import { configFolders, type ConfigFoldersEffects } from './config-folders';

// The commands of main.ts. Playwright and Vite run in Node, the only runtime
// that their documentation names, so each step starts node with the program.

export interface BrowserEffects extends ConfigFoldersEffects {
  readonly out: (line: string) => void;
  readonly err: (line: string) => void;
  // A port of this machine that no program listens on.
  readonly freePort: () => Promise<number>;
  // Runs a step with its output on the terminal, with the variables added to
  // its environment, and returns its problem, or undefined when it succeeded.
  readonly runStep: (
    step: Step,
    variables: Readonly<Record<string, string>>,
  ) => Promise<Pick<InheritedEnd, 'problem'>>;
  // Runs a step until it ends, and stops it when this program is stopped.
  readonly runStoppable: (step: Step) => Promise<InheritedEnd>;
}

const usage = `Usage: bun tools/src/browser/main.ts <command>
  install-browser                          download the browser of the page tests when it is missing
  page-tests [<folder> [<words>...]]       run the page tests of every app, or of the one in <folder>, with
                                           <words> for Playwright, such as --grep <text>
  serve <folder>                           serve the app in <folder>, such as apps/web, while it is changed`;

const usageExit = 2;

// Playwright's program, relative to the project, whose root package has it.
const playwright = 'node_modules/.bin/playwright';

// The files that make a folder an app for the command.
const pageTestsFile = 'playwright.config.ts';
const serveFile = 'vite.config.ts';

// The variable that libs/page-test/ reads the port from.
const portVariable = 'PAGE_TEST_PORT';

// Runs the command that the words name, for the project in projectFolder.
// Returns the exit code: 0 when it succeeded, 1 when it failed, and 2 for words
// that are no command. For serve, it is the server's.
export async function runBrowser(
  words: readonly string[],
  projectFolder: string,
  effects: BrowserEffects,
): Promise<number> {
  const [command, folder, ...more] = words;
  if (command === 'install-browser' && folder === undefined) {
    return report(await installBrowser(projectFolder, effects), effects);
  }
  if (command === 'page-tests') {
    return report(await runPageTests(folder, more, projectFolder, effects), effects);
  }
  if (command === 'serve' && folder !== undefined && more.length === 0) {
    return serve(folder, projectFolder, effects);
  }
  effects.err(usage);
  return usageExit;
}

function report(problems: readonly string[], effects: BrowserEffects): number {
  problems.forEach(effects.err);
  return problems.length === 0 ? 0 : 1;
}

// Downloads the headless Chromium of the project's Playwright, unless it is
// there. It is the browser of the page tests and of playwright cli. Returns the
// problems.
async function installBrowser(
  projectFolder: string,
  effects: BrowserEffects,
): Promise<readonly string[]> {
  const { problem } = await effects.runStep(
    {
      name: 'the install of the browser',
      cwd: projectFolder,
      argv: ['node', playwright, 'install', '--only-shell', '--no-progress', 'chromium'],
    },
    {},
  );
  return problem === undefined ? [] : [`the install of the browser failed: ${problem}`];
}

// Runs the page tests of the app in folder, with the words for Playwright, or
// of every app when it is undefined, one app after another. Returns the
// problems.
async function runPageTests(
  folder: string | undefined,
  words: readonly string[],
  projectFolder: string,
  effects: BrowserEffects,
): Promise<readonly string[]> {
  const chosen = await chooseFolders(folder, pageTestsFile, projectFolder, effects);
  if (typeof chosen === 'string') {
    return [chosen];
  }
  const problems: string[] = [];
  for (const app of chosen) {
    effects.out(`-- the page tests of ${app}`);
    const { problem } = await effects.runStep(
      {
        name: `the page tests of ${app}`,
        cwd: projectFolder,
        argv: ['node', playwright, 'test', '--config', app, ...words],
      },
      { [portVariable]: String(await effects.freePort()) },
    );
    if (problem !== undefined) {
      problems.push(`the page tests of ${app} failed: ${problem}`);
    }
  }
  return problems;
}

// Serves the app in folder with Vite's development server on a free port, which
// prints its address, until this program is stopped. Returns the exit code.
async function serve(
  folder: string,
  projectFolder: string,
  effects: BrowserEffects,
): Promise<number> {
  const chosen = await chooseFolders(folder, serveFile, projectFolder, effects);
  if (typeof chosen === 'string') {
    effects.err(chosen);
    return 1;
  }
  const end = await effects.runStoppable({
    name: `the server of ${folder}`,
    cwd: `${projectFolder}/${normalFolder(folder)}`,
    argv: [
      'node',
      'node_modules/.bin/vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(await effects.freePort()),
      // Fails when another program took the port meanwhile.
      '--strictPort',
    ],
  });
  return exitCodeOf(end, effects.err);
}

// The folders with a file named fileName: the given one, or all when it is
// undefined. Or the problem.
async function chooseFolders(
  folder: string | undefined,
  fileName: string,
  projectFolder: string,
  effects: BrowserEffects,
): Promise<readonly string[] | string> {
  const folders = await configFolders(projectFolder, fileName, effects);
  if (typeof folders === 'string' || folder === undefined) {
    return folders;
  }
  const chosen = normalFolder(folder);
  return folders.includes(chosen)
    ? [chosen]
    : `'folder' must be a folder of the project with a ${fileName} (${folders.join(', ')}), got ${folder}`;
}

// The folder as Git names it, without ./ and a / at its end.
function normalFolder(folder: string): string {
  return normalize(folder).replace(/\/$/, '');
}
