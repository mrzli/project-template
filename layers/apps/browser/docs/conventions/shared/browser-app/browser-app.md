The template in mrzli/project-template owns this file. Edit it there, in `layers/apps/browser/docs/conventions/shared/browser-app/`, not in this copy, which a sync overwrites.

# Browser apps

These rules apply to the apps whose pages run in a browser. They add to the
workspace's rules in `docs/conventions/shared/typescript-workspace/`. The
commands run from the project's root.

## An app

```text
apps/web/
  package.json
  tsconfig.json
  index.html
  vite.config.ts
  playwright.config.ts
  src/tsconfig.json
  src/main.ts
  test/page/tsconfig.json
  test/page/main.test.ts
```

- Vite builds the app into `dist/`. It checks no types. The workspace's type
  check does.
- An app takes `vite` from the `catalog`, since the page tests build it with that
  version.
- `src/tsconfig.json` extends `tsconfig.browser.base.json`, which adds the
  browser's types, and names `vite/client` in `types`. A library that uses the
  browser's types extends the same file.
- The `tsconfig.json` in the app's folder covers its `*.config.ts` files, which
  run in Node. It extends `tsconfig.node.base.json`, which adds Node's types and
  allows `.ts` at the end of an import, for code that Node runs as it is. Other
  code leaves the extension out, as the TypeScript rules say.
  Any other folder whose code uses Node's types, and not the browser's, extends
  the same file instead of naming `node` in its own `types`, and its package
  lists `@types/node`.
- The `tsconfig.json` of page tests extends `tsconfig.browser.base.json` and names
  `node` in `types`, since the tests run in Node and also hold code that runs in
  the page.
- A folder with a `playwright.config.ts` has page tests, which `bin/dev verify`
  finds and runs. Every app has one.
- `libs/testing/page-test/` must be a package of the workspace, so the
  `workspaces` list in the root `package.json` matches it.

## An app with several pages

A page here is an HTML file of its own, with its own script. An app with one HTML
file whose views change in the browser, such as with a router, has one page, and
this section does not apply to it. An app with one page keeps the layout above.

In an app with more than one page:

- `src/` has two folders: `pages/`, with a folder for each page, and `shared/`,
  for what more than one page uses.
- The first level below `pages/` says only which page something belongs to. What
  the code is about comes one level below, such as `pages/game/tuning/`.
- Each HTML file is beside the code of its page.
- A page never imports from the folder of another page, and `shared/` imports
  from no page. What a second page needs moves into `shared/`.
- `shared/` has no `index.ts`. Each of its folders has one, so a page loads only
  what it uses.

The check of imports of `bin/dev verify` enforces the imports between pages for a
page whose folder has code of its own and no `index.ts`, since nothing outside
can import from such a folder. So a page's script has another name, such as
`main.ts`. The check needs no setup and no list of pages.

## Page tests

A page test opens the built app in a headless browser. The tests of an app are in
its `test/page/`, named after the source file whose page or part they open, and
import `expect` and `test` from `@project-template/testing-page-test`, not from
`@playwright/test`.

- A test fails when a page reports a problem:
  - an uncaught error, or a rejected promise that nothing handles,
  - a `console.error`,
  - a request that fails, unless the page itself canceled it,
  - an answer with a status of 400 or more,
  - an HTML page in place of a file, such as an image. A server that gives
    `index.html` for every unknown path does this for a missing file.
- A test that causes a problem on purpose says so with the `expectProblem`
  fixture. It takes a pattern for the problem's text, which holds the message or
  the address. The test fails when no such problem comes.

  ```ts
  test('says that the list is missing', async ({ page, expectProblem }) => {
    expectProblem(/\/api\/list/);
    await page.goto('/');
    await expect(page.getByText('No list')).toBeVisible();
  });
  ```

- End a test by checking something that the page shows once it is ready, such as
  a heading. A problem that comes after the test's end is not seen.
- The problems of a browser context that the test makes itself, with
  `browser.newContext()`, are not seen.
- A program outside the page tests, such as one that opens every page of a running
  server, gets the same problems with `collectProblems(context)` from
  `@project-template/testing-page-test/collect-problems`. Call it before the
  context opens a page. The list that it gives grows as problems come. Node loads
  this entry as it is.
- Two parts rely on what Playwright does not document, and a test covers each:
  Playwright loads the TypeScript source of
  `@project-template/testing-page-test`, which every page test covers, and a
  request that the page canceled has the error `net::ERR_ABORTED`, which a test
  in `libs/testing/page-test/` covers.
- There are no retries. Fix a test that fails only sometimes.
- Do not compare screenshots, since pixels differ between machines.
- A page that draws on a canvas has no elements for a test to find. Give the app
  its own way to show its state, such as a text beside the canvas.

Run them:

```sh
bun tools/src/browser/main.ts page-tests                           # every app
bun tools/src/browser/main.ts page-tests apps/web                  # one app
bun tools/src/browser/main.ts page-tests apps/web --grep heading   # words for Playwright
```

A failed test leaves a trace in the app's `test-results/`, with what the page did,
showed and requested:

- `node_modules/.bin/playwright trace open <trace.zip>` reads it in the terminal,
  and then `trace actions`, `trace console` and `trace requests` list its parts.
  End with `trace close`.
- `node_modules/.bin/playwright show-trace --port 0 <trace.zip>` shows it in your
  own browser. Without `--port`, it needs a browser that the project does not
  download.

`verify` downloads the headless browser when it is missing. To download it
without `verify`, such as after an update of Playwright, run
`bun tools/src/browser/main.ts install-browser`.

## An app's own settings

`pageTestConfig()` gives Playwright's configuration, so an app adds its own
settings after it:

```ts
export default { ...pageTestConfig(), timeout: 120_000 };
```

The shared `webServer` builds only the client part of the app. An app that Vite also
builds a server part for replaces it too, with `vite build` in its command.

An app that another server serves, such as its back end, gives its own
`webServer`, on the port from `pageTestPort()`. `wait` names a line that the server
prints once it listens. Use it instead of `url`, which would also take the answer
of another program that got the port during the build:

```ts
export default {
  ...pageTestConfig(),
  webServer: {
    command: `node_modules/.bin/vite build && my-server --port ${pageTestPort()}`,
    wait: { stdout: /listening/ },
    timeout: 180_000,
  },
};
```

## Looking at a page

After a change to what a page shows or does, look at the page itself:

1. Serve the app, in the background. When the project's `AGENTS.md` names a server of
   the project's own for this, use that one, as `AGENTS.md` says. Otherwise, use
   `serve`: `bun tools/src/browser/main.ts serve apps/web`. It prints the address, on
   a port of its own, and reloads the page after a change. For `serve`:
   - A command for a person, such as one in `bin/dev`, adds `--port <port>`, with a
     port from 1024 to 65535, such as `serve apps/web --port 4770`. The browser keeps
     the data that a page stores for each address, so a fixed port keeps a page's
     stored options and bookmarks across restarts. When the port is taken, `serve`
     says so and tries a free port, where the stored data does not show.
   - Agents leave `--port` out, so that they serve on a free port beside a server of
     another checkout.
   - When the same checkout serves the app already, such as for the user, Vite
     refuses a second server and gives the address of the running one. Open that
     address instead, and leave that server running. Never pass Vite's
     `--bypass-lock`: two servers of one folder share Vite's package cache and break
     each other's pages.
2. Open the address in a headless browser:
   `node_modules/.bin/playwright cli open <address>`.
3. Look at it and use it:
   - `node_modules/.bin/playwright cli screenshot` saves a picture and prints its
     path. Read the picture.
   - `node_modules/.bin/playwright cli console error` lists the errors.
   - `snapshot` lists the page's elements with their references, and `click <ref>`
     and `press <key>` use them.
   - `node_modules/.bin/playwright cli --help` lists the other commands.
4. End with `node_modules/.bin/playwright cli close`, and stop the server if you
   started it.

- A browser session belongs to the checkout. An agent that shares its checkout
  with another one names its own session in every command, such as
  `node_modules/.bin/playwright cli -s=menu open <address>`.
- Never run `playwright cli kill-all`, which ends the sessions of every checkout.
- Open only the project's own pages. The browser runs with a flag that lets it draw
  WebGL without a graphics card, which Chromium calls unsafe for other pages.
- `.playwright/cli.config.json` chooses the browser that the page tests use. Do
  not pass `--browser`, which picks one that may not be installed.
