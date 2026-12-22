// Copied from mrzli/project-template by its sync. Edit it there.
import { createServer } from 'node:http';

import type { Page } from '@playwright/test';

import { expect, test } from '../../src/page-test';

// The pages of these tests, which the browser gets from the test itself.
const ADDRESS = 'http://page.test/';

// Opens a page with the script, on a site where /missing.png has the status
// 404, every other path is a page with the script, and nothing answers at
// /unreachable and /slow.
async function openPage(page: Page, script: string): Promise<void> {
  await page.context().route(`${ADDRESS}**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/unreachable') {
      await route.abort('connectionrefused');
      return;
    }
    if (pathname === '/slow') {
      // Never answered.
      return;
    }
    await route.fulfill({
      status: pathname === '/missing.png' ? 404 : 200,
      contentType: 'text/html',
      body: `<!doctype html><title>Page</title><script>${script}</script>`,
    });
  });
  await page.goto(ADDRESS);
}

test.describe('page-test', () => {
  test.describe('test', () => {
    test('passes for a page without problems', async ({ page }) => {
      await openPage(page, "console.warn('careful')");
      await expect(page).toHaveTitle('Page');
    });

    test('fails for a problem that the test does not expect', async ({ page }) => {
      test.fail();
      await openPage(page, "throw new Error('broken')");
    });

    interface Example {
      readonly description: string;
      readonly script: string;
      // One pattern for each problem.
      readonly expected: readonly RegExp[];
    }
    const EXAMPLES: readonly Example[] = [
      {
        description: 'an uncaught error',
        script: "throw new Error('broken')",
        expected: [/^uncaught error: Error: broken/],
      },
      {
        description: 'a rejection that nothing handles',
        script: "Promise.reject(new Error('refused'))",
        expected: [/^uncaught error: Error: refused/],
      },
      {
        description: 'a console.error',
        script: "console.error('wrong', 1)",
        expected: [/^console\.error: wrong 1/],
      },
      {
        description: 'a request that fails',
        script: "fetch('/unreachable').catch(() => {})",
        // The browser reports it on the console too.
        expected: [
          /^failed request: GET http:\/\/page\.test\/unreachable: /,
          /^console\.error: .*\/unreachable/,
        ],
      },
      {
        description: 'a status of 400 or more',
        script: "new Image().src = '/missing.png'",
        // The browser reports it on the console too.
        expected: [
          /^status 404: GET http:\/\/page\.test\/missing\.png$/,
          /^console\.error: .*\/missing\.png/,
        ],
      },
      {
        description: 'a page in place of an image',
        script: "new Image().src = '/page.png'",
        expected: [/^missing file: GET http:\/\/page\.test\/page\.png: /],
      },
    ];
    for (const { description, script, expected } of EXAMPLES) {
      test(`passes for ${description} that the test expects`, async ({ page, expectProblem }) => {
        expected.forEach(expectProblem);
        await openPage(page, script);
      });
    }

    test('fails for an expected problem that does not come', async ({ page, expectProblem }) => {
      test.fail();
      expectProblem(/broken/);
      await openPage(page, '');
    });

    test('sees the problems of a page that the page opens', async ({ page, expectProblem }) => {
      expectProblem(/^uncaught error: Error: at \/other/);
      await openPage(page, "if (location.pathname === '/other') { throw new Error('at /other'); }");
      await page.evaluate(() => {
        globalThis.open('/other');
      });
    });

    test('passes for an image that the server redirects', async ({ page }) => {
      // A server, since a route cannot follow a redirect that another one gives.
      const server = createServer((request, response) => {
        if (request.url === '/old') {
          response.writeHead(302, { location: '/new', 'content-type': 'text/html' });
          response.end('<a href="/new">Moved</a>');
        } else if (request.url === '/new') {
          response.writeHead(200, { 'content-type': 'image/svg+xml' });
          response.end('<svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"/>');
        } else {
          response.writeHead(200, { 'content-type': 'text/html' });
          response.end('<!doctype html><title>Page</title><img src="/old" alt="moved">');
        }
      });
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
      });
      const address = server.address();
      const port = address === null || typeof address === 'string' ? 0 : address.port;
      await page.goto(`http://127.0.0.1:${port}/`);
      await expect(page.getByAltText('moved')).toHaveJSProperty('naturalWidth', 3);
      server.closeAllConnections();
      server.close();
    });

    test('passes for a request that the page gives up', async ({ page }) => {
      await openPage(page, '');
      const failed = page.waitForEvent('requestfailed');
      await page.evaluate(async () => {
        const controller = new AbortController();
        const answer = fetch('/slow', { signal: controller.signal });
        controller.abort();
        await answer.catch(() => undefined);
      });
      await failed;
    });
  });

  test.describe('the headless browser', () => {
    // Playwright passes the flag that lets the browser draw WebGL with the
    // processor, which it does not document.
    test('draws WebGL 2', async ({ page }) => {
      const actual = await page.evaluate(() => {
        const context = document.createElement('canvas').getContext('webgl2');
        if (context === null) {
          return undefined;
        }
        context.clearColor(1, 0, 0, 1);
        context.clear(context.COLOR_BUFFER_BIT);
        const pixel = new Uint8Array(4);
        context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
        return [...pixel];
      });
      expect(actual).toEqual([255, 0, 0, 255]);
    });
  });
});
