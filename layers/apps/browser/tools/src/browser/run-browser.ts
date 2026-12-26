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
  // Whether a program listens on the port of this machine.
  readonly isPortTaken: (port: number) => Promise<boolean>;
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
  serve <folder> [--port <port>]           serve the app in <folder>, such as apps/web, while it is changed,
                                           on <port> when it is free, from 1024 to 65535, so that the
                                           browser keeps the data it stored for that address`;

const usageExit = 2;

// The range of the ports that serve may ask for.
const MIN_PORT = 1024;
const MAX_PORT = 65535;

// The option of serve that names the port, and Vite's option that stops it
// from clearing the terminal, which would hide the message about a taken port.
const portOption = '--port';
const clearScreenArgs = ['--clearScreen', 'false'];

// Playwright's program, relative to the project, whose root package has it.
const playwright = 'node_modules/.bin/playwright';

// The files that make a folder an app for the command.
const pageTestsFile = 'playwright.config.ts';
const serveFile = 'vite.config.ts';

// The variable that libs/testing/page-test/ reads the port from.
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
  if (command === 'serve') {
    const serveCommand = parseServeOrUndefined(words.slice(1));
    if (serveCommand !== undefined) {
      return serve(serveCommand, projectFolder, effects);
    }
  }
  effects.err(usage);
  return usageExit;
}

// What the serve command asks for: the folder, and the port it wants, when it
// names one.
interface ServeCommand {
  readonly folder: string;
  readonly port: number | undefined;
}

// Reads the words after serve, or returns undefined when they are not
// <folder> with an optional --port <port>.
function parseServeOrUndefined(words: readonly string[]): ServeCommand | undefined {
  const [folder, ...more] = words;
  if (folder === undefined) {
    return undefined;
  }
  if (more.length === 0) {
    return { folder, port: undefined };
  }
  const [option, value, ...rest] = more;
  if (option !== portOption || value === undefined || rest.length > 0) {
    return undefined;
  }
  const port = parsePortOrUndefined(value);
  return port === undefined ? undefined : { folder, port };
}

// The port that text names, when it is a whole number of decimal digits in
// the range of the ports that serve may ask for.
function parsePortOrUndefined(text: string): number | undefined {
  if (!/^[0-9]+$/.test(text)) {
    return undefined;
  }
  const port = Number(text);
  return port >= MIN_PORT && port <= MAX_PORT ? port : undefined;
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

// Serves the app in folder with Vite's development server, which prints its
// address, until this program is stopped. It serves on the wanted port when it
// is free, and otherwise, or when no port is wanted, on a free port. Vite refuses
// a second server for the same folder, and gives the address of the first. Its
// --bypass-lock would allow one, but the two would share Vite's package cache and
// break each other's pages. Returns the exit code.
async function serve(
  command: ServeCommand,
  projectFolder: string,
  effects: BrowserEffects,
): Promise<number> {
  const { folder } = command;
  const chosen = await chooseFolders(folder, serveFile, projectFolder, effects);
  if (typeof chosen === 'string') {
    effects.err(chosen);
    return 1;
  }
  const { port, fallback } = await servePort(command.port, effects);
  const end = await effects.runStoppable({
    name: `the server of ${folder}`,
    cwd: `${projectFolder}/${normalFolder(folder)}`,
    argv: [
      'node',
      'node_modules/.bin/vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      // Fails when another program took the port meanwhile.
      '--strictPort',
      ...(fallback ? clearScreenArgs : []),
    ],
  });
  return exitCodeOf(end, effects.err);
}

// The port to serve on: the wanted one when it is free. Otherwise a free port,
// and fallback is true, after a message that says so. Without a wanted port, the
// port is free and fallback is false.
async function servePort(
  wanted: number | undefined,
  effects: BrowserEffects,
): Promise<{ readonly port: number; readonly fallback: boolean }> {
  if (wanted === undefined) {
    return { port: await effects.freePort(), fallback: false };
  }
  if (!(await effects.isPortTaken(wanted))) {
    return { port: wanted, fallback: false };
  }
  const port = await effects.freePort();
  effects.err(
    `The port ${wanted} is taken, so serve tries port ${port}. Data that the browser stored for http://127.0.0.1:${wanted} does not show there. When this checkout serves the app already, Vite stops and gives that server's address.`,
  );
  return { port, fallback: true };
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
