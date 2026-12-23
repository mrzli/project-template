// Copied from mrzli/project-template by its sync. Edit it there.
import { describe, expect, it } from 'bun:test';

import type { InheritedEnd, Step } from '../../src/bootstrap';
import { runBrowser, type BrowserEffects } from '../../src/browser/run-browser';

const PROJECT = '/p/app';

interface World {
  // The files that Git lists.
  readonly listed?: readonly string[];
  // The names of the steps that fail.
  readonly failing?: readonly string[];
  // The ports that another program listens on.
  readonly taken?: readonly number[];
}

function worldOf(world: World) {
  const ran: string[] = [];
  const shown: string[] = [];
  let port = 5000;
  function run(step: Step, variables: Readonly<Record<string, string>>): Promise<InheritedEnd> {
    const values = Object.entries(variables).map(([name, value]) => `${name}=${value} `);
    ran.push(`${step.cwd}: ${values.join('')}${step.argv.join(' ')}`);
    const fails = world.failing?.includes(step.name) === true;
    return Promise.resolve({
      kind: 'ended',
      exitCode: fails ? 3 : 0,
      problem: fails ? 'exit status 3' : undefined,
    });
  }
  const effects: BrowserEffects = {
    out: (line) => {
      shown.push(`out: ${line}`);
    },
    err: (line) => {
      shown.push(`err: ${line}`);
    },
    readText: () => Promise.resolve(''),
    freePort: () => {
      port += 1;
      return Promise.resolve(port);
    },
    isPortTaken: (wanted) => Promise.resolve(world.taken?.includes(wanted) === true),
    runStep: run,
    runStoppable: (step) => run(step, {}),
    runStepCaptured: () =>
      Promise.resolve({
        problem: undefined,
        stdout: (world.listed ?? []).map((path) => `${path}\0`).join(''),
      }),
  };
  return { ran, shown, effects };
}

const APPS = { listed: ['apps/web/playwright.config.ts', 'apps/admin/fe/playwright.config.ts'] };

describe('run-browser', () => {
  describe('runBrowser()', () => {
    describe('install-browser', () => {
      it('installs only the headless browser', async () => {
        const world = worldOf({});
        expect(await runBrowser(['install-browser'], PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app: node node_modules/.bin/playwright install --only-shell --no-progress chromium',
        ]);
      });

      it('says that the install failed', async () => {
        const world = worldOf({ failing: ['the install of the browser'] });
        expect(await runBrowser(['install-browser'], PROJECT, world.effects)).toBe(1);
        expect(world.shown).toEqual(['err: the install of the browser failed: exit status 3']);
      });
    });

    describe('page-tests', () => {
      it('runs the tests of every app, each on a free port of its own', async () => {
        const world = worldOf(APPS);
        expect(await runBrowser(['page-tests'], PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app: PAGE_TEST_PORT=5001 node node_modules/.bin/playwright test --config apps/admin/fe',
          '/p/app: PAGE_TEST_PORT=5002 node node_modules/.bin/playwright test --config apps/web',
        ]);
      });

      it('goes on after an app that fails, and exits 1', async () => {
        const world = worldOf({ ...APPS, failing: ['the page tests of apps/admin/fe'] });
        expect(await runBrowser(['page-tests'], PROJECT, world.effects)).toBe(1);
        expect(world.ran).toHaveLength(2);
        expect(world.shown.at(-1)).toBe(
          'err: the page tests of apps/admin/fe failed: exit status 3',
        );
      });

      it('runs the tests of one app, with the words for Playwright', async () => {
        const world = worldOf(APPS);
        const words = ['page-tests', './apps/web/', '--grep', 'heading'];
        expect(await runBrowser(words, PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app: PAGE_TEST_PORT=5001 node node_modules/.bin/playwright test --config apps/web --grep heading',
        ]);
      });

      it('refuses a folder that is no app, and names the apps', async () => {
        const world = worldOf(APPS);
        expect(await runBrowser(['page-tests', 'web'], PROJECT, world.effects)).toBe(1);
        expect(world.ran).toEqual([]);
        expect(world.shown).toEqual([
          "err: 'folder' must be a folder of the project with a playwright.config.ts (apps/admin/fe, apps/web), got web",
        ]);
      });
    });

    describe('serve', () => {
      const listed = ['apps/web/vite.config.ts'];

      it("runs Vite's server in the app's folder on a free port", async () => {
        const world = worldOf({ listed });
        expect(await runBrowser(['serve', 'apps/web/'], PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app/apps/web: node node_modules/.bin/vite --host 127.0.0.1 --port 5001 --strictPort',
        ]);
      });

      it('serves on the wanted port when it is free', async () => {
        const world = worldOf({ listed });
        const words = ['serve', 'apps/web', '--port', '4770'];
        expect(await runBrowser(words, PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app/apps/web: node node_modules/.bin/vite --host 127.0.0.1 --port 4770 --strictPort',
        ]);
        expect(world.shown).toEqual([]);
      });

      it('accepts the first and the last port of the range', async () => {
        for (const port of ['1024', '65535']) {
          const world = worldOf({ listed });
          expect(
            await runBrowser(['serve', 'apps/web', '--port', port], PROJECT, world.effects),
          ).toBe(0);
          expect(world.ran).toEqual([
            `/p/app/apps/web: node node_modules/.bin/vite --host 127.0.0.1 --port ${port} --strictPort`,
          ]);
        }
      });

      it('tries another free port when the wanted one is taken, and says so', async () => {
        const world = worldOf({ listed, taken: [4770] });
        const words = ['serve', 'apps/web', '--port', '4770'];
        expect(await runBrowser(words, PROJECT, world.effects)).toBe(0);
        expect(world.ran).toEqual([
          '/p/app/apps/web: node node_modules/.bin/vite --host 127.0.0.1 --port 5001 --strictPort --clearScreen false',
        ]);
        expect(world.shown).toEqual([
          "err: The port 4770 is taken, so serve tries port 5001. Data that the browser stored for http://127.0.0.1:4770 does not show there. When this checkout serves the app already, Vite stops and gives that server's address.",
        ]);
      });

      it("exits with the server's exit code", async () => {
        const world = worldOf({ listed, failing: ['the server of apps/web'] });
        expect(await runBrowser(['serve', 'apps/web'], PROJECT, world.effects)).toBe(3);
      });

      it('refuses a folder that is no app', async () => {
        const world = worldOf({ listed });
        expect(await runBrowser(['serve', 'libs/a'], PROJECT, world.effects)).toBe(1);
        expect(world.shown).toEqual([
          "err: 'folder' must be a folder of the project with a vite.config.ts (apps/web), got libs/a",
        ]);
      });
    });

    it('exits 2 for an invalid --port', async () => {
      for (const words of [
        ['serve', 'apps/web', '--port'],
        ['serve', 'apps/web', '--port', 'abc'],
        ['serve', 'apps/web', '--port', '1023'],
        ['serve', 'apps/web', '--port', '65536'],
        ['serve', 'apps/web', '--port', '4770', 'x'],
        ['serve', 'apps/web', 'x'],
        ['serve', 'apps/web', '--foo', '4770'],
        ['serve', 'apps/web', '--port', '1e4'],
        ['serve', 'apps/web', '--port', '0x1000'],
      ]) {
        const world = worldOf({ listed: ['apps/web/vite.config.ts'] });
        expect(await runBrowser(words, PROJECT, world.effects)).toBe(2);
        expect(world.ran).toEqual([]);
        expect(world.shown[0]).toStartWith('err: Usage: bun tools/src/browser/main.ts <command>');
      }
    });

    it('exits 2 for words that are no command', async () => {
      for (const words of [
        [],
        ['open'],
        ['serve'],
        ['serve', 'a', 'b'],
        ['install-browser', 'x'],
      ]) {
        const world = worldOf({});
        expect(await runBrowser(words, PROJECT, world.effects)).toBe(2);
        expect(world.shown[0]).toStartWith('err: Usage: bun tools/src/browser/main.ts <command>');
      }
    });
  });
});
