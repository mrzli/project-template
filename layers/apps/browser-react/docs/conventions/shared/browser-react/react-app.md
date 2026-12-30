The template in mrzli/project-template owns this file. Edit it there, in `layers/apps/browser-react/docs/conventions/shared/browser-react/`, not in this copy, which a sync overwrites.

# React apps

These rules apply to the browser apps with React, and to the packages with React
code that they use. They add to the rules of every browser app in
`docs/conventions/shared/browser-app/`.

## An app

- `src/main.tsx` only starts the app. `src/setup/` is the entry point: it makes
  what the app uses of the browser, creates the router, and shows the app.
  `src/app/` has the app: its routes, its pages, and its contexts.
- A context sits in `src/app/`, never in `src/setup/`. The entry point imports the
  routes, the routes import the pages, and the pages read the context, so a
  context beside the entry point makes an import cycle.
- The router is React Router's `createBrowserRouter`. The app's `vite.config.ts`
  leaves out `appType`, so that Vite answers the path of each page with
  `index.html`.

## Pages and state

- Only the top component of a page, the one that its route shows, reads the
  context and the address. It passes the components below it props, as narrow as
  what each uses.
- State that must outlive a page is kept above the router. The rest is the page's
  own, and goes when the user leaves the page.
- An effect lists every value that it reads. It may also list one only to run again
  when it changes, such as a retry counter.

## The shared settings

- The `tsconfig.json` of a folder with React code, or with tests that import it,
  extends `tsconfig.react.base.json`. It sets up JSX, and leads the app and the
  linked libraries to one copy of the types of React and of
  `@js-temporal/polyfill`. The root's `package.json` lists the types of React, so
  the packages do not. A `tsconfig.json` with `paths` of its own repeats those of
  the base, since it replaces them.
- `resolve.dedupe` in `vite.config.ts` does the same for the packages themselves.
  The app lists each package named there in its own `package.json`.
- The root's `.oxlintrc.json` extends `.oxlintrc.react.base.json`, the lint rules
  for React. A sync adds that line again when it is missing. A project's exceptions
  go into `overrides`, as for the other lint rules, such as `react/rules-of-hooks`
  off for a package of its own with Playwright fixtures, whose `use()` is no hook.
- An app that uses `@mrzli-jslib/controls` lists `recharts` and
  `@js-temporal/polyfill` too, which the library requires. Its style sheet imports
  the library's theme, and names the library's folders in `@source` lines, relative
  to the style sheet. Without those lines, the controls have no look.
