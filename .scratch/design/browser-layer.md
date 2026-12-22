# The browser app layer

**Agreed on 2026-12-22:** the three decisions below, each as recommended, and
slice 1. The occasion is a planned 2D browser game in TypeScript with Phaser 4,
where agents write most of the code. The layer is general: the user's usual
browser app is a React app, often with a back end, which would use this layer
under the React layer. Facts are marked as **ran**, **documented**, **read
in the source** or **assumed**. The trials ran in a throwaway project on
2026-12-22, with Vite 8.3.8, Playwright 1.65.1 and Bun 1.5.0, on the user's Arch
machine.

## In short

- A new layer, `apps/browser`, on top of `workspaces/typescript`. It holds what
  any page needs, without a framework: Vite, compiler options for browser code, a
  starting page, and a check that opens the page and fails on errors.
- The planned React layer requires it later, and adds only React's parts.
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
   tests do not notice a page that fails to start. It took about 5 seconds for
   three tests (ran).
3. **`verify` downloads the browser when it is missing.**
   - (a) Yes, as it already installs the packages.
   - (b) It fails, and names the command to run.

   Agreed: (a). Each Playwright version needs its own browser build
   (documented), so with (b) every update stops the next `verify` once on each
   machine. The download goes to `~/.cache/ms-playwright`, which all projects
   share, and takes 700 MB there for one version with all its parts (measured).

## What the layer holds

Requires `workspaces/typescript`.

| File | Kind | Holds |
| --- | --- | --- |
| `tsconfig.browser.base.json` | owned | extends `tsconfig.base.json`, adds the DOM to `lib` |
| `tools/src/browser/`, its tests | owned | the program behind the check and `serve` |
| `libs/page-test/` | owned | the Playwright configuration and the `test` that fails on page errors, for every app |
| `docs/conventions/shared/browser-app/` | owned | the short rules for agents |
| `apps/web/` | started | `index.html`, `src/main.ts`, `vite.config.ts`, `playwright.config.ts`, one page test, and a `tsconfig.json` per code folder |
| `package.json` | merged | catalog versions of `vite` and `@playwright/test` |
| `tools/checks.json` | merged | the steps "browser" (prepares) and "page tests" |
| `.gitignore` | merged | `dist/`, the tests' output, `.playwright-cli/` |

- `src/tsconfig.json` names `vite/client` in `types` (documented). Vite checks no
  types (documented), and the workspace's type check covers the app.
- `libs/page-test/` is owned, so that a sync improves the check in every
  project. Its package name cannot hold the project's name, since owned files
  have no placeholders.
- Page tests go in `test/page/`, as the shared testing rules name folders by
  kind.

## The page check

For each app with a `playwright.config.ts`, the program builds it, finds a free
port, serves the build with `vite preview` on that port and runs Playwright.

- **What fails a test:** an uncaught error, a `console.error`, a request that
  fails, and an answer with a status of 400 or more. Playwright has no setting
  for this, so a fixture that every test gets collects them (ran for an uncaught
  error and `console.error`). A test that expects an error says so.
- **Ports:** the program asks the system for a free port and passes it on, and
  `--strictPort` makes Vite fail when another program took it meanwhile. So
  several checkouts can run the check at once (ran, two at once). Vite's own
  port 0 is not documented. The lab's fixed ports collided in a sync.
- **A busy machine:** six runs of three tests all passed with every one of 24
  processors kept busy, in 4.4 to 6.7 seconds (ran). The time limits go up all
  the same, few tests run at once, and there are no retries, so an unreliable
  test shows. A failed test keeps its trace.
- **Canvas and WebGL:** WebGL 2 works in the headless browser with no flag of
  our own, drawn by the processor (ran). Playwright passes the needed flag itself
  (read in the source, not documented), so a test of the layer covers it. Pixels
  may differ from those of a graphics card, so the layer compares no screenshots.
- **The limit of it:** a canvas has no elements for a test to find. The check
  shows that a game starts without errors, not that it plays right. The game
  needs a way of its own to read its state.

## How an agent uses a page

- `bun tools/src/browser/main.ts serve <app>` starts Vite's dev server on a free
  port and prints the address.
- `node_modules/.bin/playwright cli` then drives it: `open`, `press`,
  `screenshot`, `console error` and `close` (ran, each). Playwright's documentation
  recommends it for coding agents. The version inside the pinned Playwright
  package is used, not the separate `@playwright/cli`, which is a 0.x release and
  may want another browser build. A session name per checkout keeps agents apart.
- The rules say to look at the page after a change to it, and to close the
  session.

## What stays out

Phaser, a debug panel, a fixed timestep and anything else of a game, Electron,
React, Tailwind, Storybook, component tests in the browser, a back end and its
proxy, and hosting.

## Slices

1. The layer, with the check, `serve`, the rules, and its run in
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
- Playwright documents Node, not Bun, as what runs it. Node is installed here
  through mise. The tests also passed under Bun (ran). The layer has to name Node
  as a requirement, or accept Bun with a test.
- Not tried: Phaser itself, a shared `libs/page-test/` package, which browser
  build the command-line tool opens, and macOS.
