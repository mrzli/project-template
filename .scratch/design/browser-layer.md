# The browser app layer

**Agreed on 2026-12-22:** the three decisions below, each as recommended, and
slice 1. The occasion is a planned 2D browser game in TypeScript with Phaser 4,
where agents write most of the code. The layer is general: the user's usual
browser app is a React app, often with a back end, which would use this layer
under the React layer. Facts are marked as **ran**, **documented**, **read
in the source** or **assumed**. The trials ran in a throwaway project on
2026-12-22, with Vite 8.3.8, Playwright 1.65.1 and Bun 1.5.0, on the user's Arch
machine. **Slice 1 is built**, with Vite 8.4.4 and Playwright 1.66.1, the newest
versions that the three-day minimum age allows. "What slice 1 changed" lists where
it differs from the proposal, and the sections below describe what is built.

## In short

- A layer, `apps/browser`, on top of `workspaces/typescript`. It holds what
  any page needs, without a framework: Vite, compiler options for browser code,
  and a check that opens each app's page and fails on errors. It starts no page.
- The layer `apps/browser-plain` requires it, and starts a page without a
  framework in `apps/web/`.
- The layer `apps/browser-react` requires it too, and adds only React's parts:
  `react-layer.md` beside this file.
- `bin/dev verify` runs the page check, in a headless browser.
- Agents open the running page with the command-line tool that Playwright
  includes.

## Decisions

1. **Two layers, browser and React, instead of the one React layer agreed
   before.**
   - (a) Split: `apps/browser` now, and `apps/react` on top when it is due.
   - (b) One React layer that also serves pages without React.
   - (c) No layer: the game sets this up itself.

   Agreed: (a). Vite, the DOM's types, the page check and the agents' tool do
   not depend on React: in the lab, React is one plugin line in the Vite
   configuration, and the types and `jsx` in the compiler options. (b) gives the
   game React's packages and rules. (c) loses the setup for the next page.
   What (a) risks: the layer starts from one new project and the lab's evidence,
   so a second user may move a border. The React layer still waits, as agreed.
2. **The page check is part of `verify`.**
   - (a) Yes, for every app.
   - (b) A command of its own, which agents run when they change a page.

   Agreed: (a). A check that is not in `verify` gets forgotten, and unit
   tests do not notice a page that fails to start. It adds about 4.5 seconds to
   the `verify` of a new project (ran, see "Measured").
3. **`verify` downloads the browser when it is missing.**
   - (a) Yes, as it already installs the packages.
   - (b) It fails, and names the command to run.

   Agreed: (a). Each Playwright version needs its own browser build
   (documented), so with (b) every update stops the next `verify` once on each
   machine. The download goes to `~/.cache/ms-playwright`, which all projects
   share, and takes 700 MB there for one version with all its parts (measured).

4. **Two behaviors that Playwright does not document,** each covered by tests
   that run in every project. Agreed on 2026-12-22, since the documented ways are
   worse:
   - Chromium's name for a request that the page cancels, `net::ERR_ABORTED`.
     The documented way, the `canceled` field of the DevTools protocol, needs a
     session per page and more code for popups and workers.
   - Playwright loads the TypeScript source of `libs/testing/page-test/`. The
     documented way is to write that package in JavaScript.

## What the layer holds

Requires `workspaces/typescript`. The row of `apps/web/` is
`apps/browser-plain`'s, which holds nothing else.

| File | Kind | Holds |
| --- | --- | --- |
| `tsconfig.browser.base.json` | owned | extends `tsconfig.base.json`, adds the DOM to `lib` |
| `tsconfig.node.base.json` | owned | extends `tsconfig.base.json`, adds Node's types and allows `.ts` in imports |
| `tools/src/browser/`, its tests | owned | the program behind the check and `serve` |
| `libs/testing/page-test/` | owned | the package `@project-template/testing-page-test`: Playwright's configuration, the `test` that fails on page errors, and the tests of both |
| `.playwright/cli.config.json` | owned | makes `playwright cli` use the headless Chromium |
| `docs/conventions/shared/browser-app/` | owned | the short rules for agents |
| `apps/web/` | started by `apps/browser-plain` | `index.html`, `src/main.ts`, `vite.config.ts`, `playwright.config.ts`, one page test, and a `tsconfig.json` per code folder |
| `package.json` | merged | catalog versions of `vite`, `@playwright/test` and `@types/node`, and `@playwright/test` at the root |
| `tools/checks.json` | merged | the steps "browser" (prepares) and "page tests" |
| `.gitignore` | merged | `dist/`, `test-results/`, `.playwright-cli/` |

- `src/tsconfig.json` names `vite/client` in `types` (documented). Vite checks no
  types (documented), and the workspace's type check covers the app.
- `libs/testing/page-test/` is owned, so that a sync improves the check in every
  project. Its package name cannot hold the project's name, since owned files
  have no placeholders. The scope `@project-template` says who owns it, and no
  project's own scope can equal it, except this repository's.
- Page tests go in `test/page/`, as the shared testing rules name folders by
  kind.
- `@types/node` is there because the page tests' configuration reads its port
  from the environment.

## The page check

The program finds the apps by their `playwright.config.ts` through Git. For each,
it asks the system for a free port and runs Playwright in Node. Playwright's
`webServer` starts `libs/testing/page-test/src/serve-build.ts`, which builds the
app and serves the build on that port with Vite's documented functions `build()`
and `preview()`, and then prints a line of its own.

- **An app's part** is one line, `export default pageTestConfig()`, and its tests.
  It adds a setting by spreading that object, which needs no merging that
  Playwright does not document. An app that its back end serves replaces
  `webServer`. A React page with a path from a router, served by a back end of
  its own, worked this way without a change to the layer's files (ran).
- **What fails a test:** an uncaught error, a rejection that nothing handles, a
  `console.error`, a request that fails, an answer with a status of 400 or more,
  and an HTML page in place of an image, script or other file. Playwright has no
  setting for this, so a fixture that every test gets collects them from the
  browser context, which also covers the pages that a page opens.
- **A missing file can have the status 200.** Vite answers an unknown path with
  `index.html` for an app with a router (ran, also for an image). So the fixture
  also checks what kind of file came, and `apps/web/` starts with
  `appType: 'mpa'`, which gives a 404.
- **A request that the page itself cancels is no problem,** such as a `fetch` that
  a React effect aborts. Chromium calls it `net::ERR_ABORTED`, which Playwright
  does not document, so a test of the layer covers it.
- **An expected problem:** the test calls `expectProblem(pattern)`. It fails when
  no such problem comes, so an expectation that is out of date shows.
- **Ports:** `strictPort` makes Vite fail when another program took the port
  meanwhile. Playwright waits for the program's own line, not for an answer at the
  address, which another program could give (ran). Vite does not document that
  `preview()` waits until the server listens. So the program checks Node's
  documented `server.listening`, and waits for the `listening` event when it is
  false. Several checkouts can run the check at once (ran, two at once). Vite's
  own port 0 is not documented. The lab's fixed ports collided in a sync.
- **Node runs `serve-build.ts` as it is,** by leaving out its types, which Node
  documents from version 22.18 on. The README names that version. Node needs file
  extensions in imports, which the lint rules refuse, so the file imports no other
  file of the package.
- **A busy machine:** six runs all passed with every one of 24 processors kept
  busy, in 7.6 to 9.3 seconds instead of 4 (ran). The time limits are 60 seconds
  for a test, 15 for a check and 3 minutes for the build, two tests run at once,
  and there are no retries, so an unreliable test shows. A failed test keeps its
  trace.
- **Canvas and WebGL:** the configuration passes Chromium's documented flag
  `--enable-unsafe-swiftshader`, which lets the processor draw WebGL, through
  Playwright's documented `launchOptions.args`. Without any flag, WebGL 2 does not
  work in the headless browser, and with ours alone it does (ran). A page test in
  `libs/testing/page-test/` covers it. Chromium calls the flag unsafe for
  untrusted pages, and these tests open the project's own. Pixels may differ
  from those of a graphics card, so the layer compares no screenshots.
- **The limit of it:** a canvas has no elements for a test to find. The check
  shows that a game starts without errors, not that it plays right. The game
  needs a way of its own to read its state.

## How an agent uses a page

- `bun tools/src/browser/main.ts serve <folder>` starts Vite's dev server on a free
  port, and Vite prints the address. Stopping the program stops the server (ran).
- `node_modules/.bin/playwright cli` then drives it: `open`, `press`,
  `screenshot`, `console error` and `close` (ran, each). Playwright's documentation
  recommends it for coding agents. The version inside the pinned Playwright
  package is used, not the separate `@playwright/cli`, which is a 0.x release and
  may want another browser build.
- By default the tool opens the machine's own Google Chrome (documented). The
  owned `.playwright/cli.config.json` names `chromium` instead, and then it runs
  the headless shell that the page tests use (ran, seen in the process list). It
  also passes the flag for WebGL, in the documented `launchOptions.args`.
- The tool's sessions belong to the folder with `.playwright/`, so two checkouts
  do not meet (ran; the documentation says per workspace, and the folder is read
  in the source). Only agents that share a checkout need a session name.
- The rules say to look at the page after a change to it, and to close the
  session.

## The download

`playwright install --only-shell chromium` gets the headless shell (291 MB
unpacked) and FFmpeg (5 MB), not the full Chromium (414 MB more). Both the page
tests and `playwright cli` run in the headless shell. What needs the full browser
is the trace viewer's own window, for which the rules give `--port 0`, which opens
it in the user's browser, and a headed run.

## Measured

`bin/dev verify` of a new project with its packages and the browser installed, in
seconds, the median of three runs (ran):

| Project | Seconds |
| --- | --- |
| with `workspaces/typescript` | 2.2 |
| the same with `apps/browser` | 6.5 |

Of the difference, the check for the browser takes 0.3, the page test of
`apps/web/` 0.9, and the tests of `libs/testing/page-test/` 2.9, of which 2 are
the wait for a problem that does not come. The first download took 9 seconds.

## What slice 1 changed

- **Playwright starts the build and the server, not `tools/src/browser/`.** An app
  can then replace how it is served, and `libs/testing/page-test/` can test
  itself without a build.
- **`libs/testing/page-test/` has page tests of its own.** They run in every
  project, since only there Playwright and its browser are installed.
- **No session name per checkout,** since the tool separates checkouts itself.
- **`.playwright/cli.config.json` and `@types/node`** were not in the proposal.
- **The check also fails for an HTML page in place of a file,** and ignores a
  request that the page cancels.

## What stays out

Phaser, a debug panel, a fixed timestep and anything else of a game, Electron,
React, Tailwind, Storybook, component tests in the browser, a back end and its
proxy, and hosting.

## Slices

1. **Built:** the layer, with the check, `serve`, the rules, and its run in
   `verify-layers`, which has to know the new `layers/apps/` folder.
2. The game's project starts from it, and reports what does not fit.
3. The lab may take it, if the user wants that. Its shared Vite and Playwright
   code also handles its back ends, so part of it would stay.

## Risks, and what is not verified

- Playwright does not officially support Arch. It downloads its build for Ubuntu
  24.04 and says so on each install. That build works on this machine, for the lab
  too (ran).
- That `playwright install` downloads nothing when the browser is there is read in
  the source, not documented. It took 1.8 seconds (ran).
- Playwright documents Node, not Bun, as what runs it, so the program starts it
  with Node, and says so when Node is missing. The README named Node as a
  requirement already.
- Playwright does not document that it loads the TypeScript source of a package of
  the workspace. It does, also without file extensions in the imports (ran), and
  every page test fails when that changes.
- Phaser 4.3.0 ran once in a throwaway project: its types, a first scene in WebGL,
  the check, and a picture through `playwright cli`. The lint rules want
  `import * as Phaser`, not the default import. Vite warns about the size of its
  file, without failing.
- `apps/browser-react` starts files in `apps/web/`, as `apps/browser-plain` does,
  since two layers that no layer needs together may start the same path, and a
  project takes only one of them.
- Not tried: macOS.
