// Copied from mrzli/project-template by its sync. Edit it there.
import type { BrowserContext, ConsoleMessage, Request, Response } from '@playwright/test';

// What goes wrong in the pages of a browser context, as lines to show, and how
// it compares with what a test expects.

// The kinds of resource that a page never gets as an HTML page. A server that
// answers every unknown path with index.html, as Vite does for an app with a
// router in the browser, gives one for a missing file, with the status 200.
const assetTypes: readonly string[] = [
  'font',
  'image',
  'manifest',
  'media',
  'script',
  'stylesheet',
  'texttrack',
];

// How Chromium names a request that the page itself gave up, such as a fetch
// that it aborted or a request that it left by going to another page.
// This text is undocumented: Playwright documents only that the error is a text
// such as net::ERR_FAILED. test/page/page-test.test.ts covers it, with a request
// that the page gives up.
const canceled = 'net::ERR_ABORTED';

// Collects the problems of every page of the context, from now on: an uncaught
// error, a console.error, a request that failed, and an answer with a status of
// 400 or more or with a page in place of a file. The list grows as they happen.
export function collectProblems(context: BrowserContext): readonly string[] {
  const problems: string[] = [];
  function add(line: string | undefined): void {
    if (line !== undefined) {
      problems.push(line);
    }
  }
  context.on('weberror', (webError) => {
    const error = webError.error();
    add(`uncaught error: ${error.stack ?? error.message}`);
  });
  context.on('console', (message) => {
    add(consoleProblem(message));
  });
  context.on('requestfailed', (request) => {
    add(requestProblem(request));
  });
  context.on('response', (response) => {
    add(responseProblem(response));
  });
  return problems;
}

function consoleProblem(message: ConsoleMessage): string | undefined {
  return message.type() === 'error'
    ? `console.error: ${message.text()} (${message.location().url})`
    : undefined;
}

function requestProblem(request: Request): string | undefined {
  const reason = request.failure()?.errorText ?? 'no reason given';
  return reason === canceled
    ? undefined
    : `failed request: ${request.method()} ${request.url()}: ${reason}`;
}

function responseProblem(response: Response): string | undefined {
  const request = response.request();
  const asked = `${request.method()} ${response.url()}`;
  if (response.status() >= 400) {
    return `status ${response.status()}: ${asked}`;
  }
  // A redirect often has an HTML page as its body. Its target has a response of
  // its own.
  if (response.status() >= 300) {
    return undefined;
  }
  const type = response.headers()['content-type'] ?? '';
  return assetTypes.includes(request.resourceType()) && type.startsWith('text/html')
    ? `missing file: ${asked}: the answer is an HTML page, not the ${request.resourceType()}`
    : undefined;
}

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
