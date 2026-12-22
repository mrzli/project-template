// Copied from mrzli/project-template by its sync. Edit it there.
import { devices, type PlaywrightTestConfig } from '@playwright/test';

// The configuration of an app's page tests, which its playwright.config.ts
// exports.

// The environment variable with the port that the app is served on. The
// program in tools/src/browser/, which runs Playwright, sets it to a free one.
const portVariable = 'PAGE_TEST_PORT';

// Only this machine reaches the server.
const host = '127.0.0.1';

// The time limits, in milliseconds. They are far above what a page needs, since
// other checks may keep every processor busy.
const testTimeLimit = 60_000;
const expectTimeLimit = 15_000;
const serverTimeLimit = 180_000;

// How many tests run side by side, few because other checks run beside them.
const testsAtOnce = 2;

// The configuration of the page tests of the app whose playwright.config.ts
// calls this: the tests in the app's test/page/, on a build of the app that
// Vite serves, in the headless Chromium.
export function pageTestConfig(): PlaywrightTestConfig {
  return configOnPort(pageTestPort());
}

// The port that the app is served on, for an app that starts a server of its
// own in place of the shared one.
export function pageTestPort(): number {
  // oxlint-disable-next-line no-restricted-properties -- Read while Playwright loads its configuration, which is where the program starts.
  return parsePort(process.env[portVariable]);
}

// The port in the variable's value.
export function parsePort(value: string | undefined): number {
  const port = Number(value);
  if (value === undefined || !/^\d+$/.test(value) || port < 1 || port > 65_535) {
    throw new Error(
      `'${portVariable}' must be a port, got ${value ?? 'nothing'}. Run the page tests with: bun tools/src/browser/main.ts page-tests`,
    );
  }
  return port;
}

// The configuration for an app served on the port.
export function configOnPort(port: number): PlaywrightTestConfig {
  const address = `http://${host}:${port}/`;
  const vite = 'node_modules/.bin/vite';
  return {
    testDir: 'test/page',
    outputDir: 'test-results',
    // A test that passes only when it runs again is a fault to find.
    retries: 0,
    forbidOnly: true,
    fullyParallel: true,
    workers: testsAtOnce,
    timeout: testTimeLimit,
    expect: { timeout: expectTimeLimit },
    reporter: 'list',
    use: {
      ...devices['Desktop Chrome'],
      baseURL: address,
      trace: 'retain-on-failure',
    },
    webServer: {
      // In the app's folder. --strictPort fails when another program took the
      // port, where Vite would otherwise choose another one.
      command: `${vite} build && ${vite} preview --host ${host} --port ${port} --strictPort`,
      // The line in which Vite prints its address once it listens, whose format it
      // does not document. Without it no page test starts. Waiting for an answer at
      // the address instead would take that of any program that got the port during
      // the build, such as another checkout's server.
      wait: { stdout: new RegExp(`${host}.*${port}`) },
      timeout: serverTimeLimit,
    },
  };
}
