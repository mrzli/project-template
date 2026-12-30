# The React layer

Under discussion since 2026-12-29. Only what "Agreed" lists is decided.

## Agreed

- Build the React layer now, on top of `apps/browser`. `nereus` is the second React
  project on the template, next to the trading lab. Agreed on 2026-12-29.
- It holds the rules and settings that both projects share: React Router's
  `createBrowserRouter`; only the top component of a page reads the context and the
  address, and passes narrow props down; state that must outlive a page is above the
  router; the compiler options for React.
- How a project loads its data stays out, since the two differ: the lab uses the
  router's loaders, `nereus` does not.
- An app with a router leaves out `appType: 'mpa'`, so Vite answers each path with
  `index.html`, and the page tests catch a missing script. No plugin for it. Agreed on
  2026-12-29.
- Two sibling layers on the shared parent `apps/browser`. The parent keeps Vite, the page
  tests, `serve` and the rules, and starts no page. One sibling starts a page without
  React. The other starts a page with React and holds React's rules and settings. Agreed
  on 2026-12-29.
  - Their names are `apps/browser-plain` and `apps/browser-react`, so that another kind of
    app, such as `apps/desktop`, can have siblings of its own without a clash. Rejected:
    `apps/browser/plain` and `apps/browser/react`, since the parent would need a filler
    name such as `apps/browser/shared`.
  - Both start `apps/web/`. Two layers may start the same file, and a project may take
    only one of them: `create` and `add` refuse both together.
  - `verify-layers` checks two projects, one for each sibling.
  - `add` leaves the starting page out of a project that has apps of its own, such as
    `nereus`.
  - Rejected: a React layer that replaces the starting files of `apps/browser`, since it
    would list every one of them. A React app in a folder of its own, since each new
    project would delete the other one. A React layer without a page, since each project
    would convert the plain one by hand.
- Tailwind and the controls library `@mrzli-jslib/controls` belong to it. The starting
  page uses the library's theme and a control or two, and a project can remove both, since
  it owns that page. Rejected: only Tailwind, or neither, since both React projects use
  both and the setup is easy to get wrong. Agreed on 2026-12-30.
  - It follows that the layer sets `resolve.dedupe` for what the app and the library must
    share, `react` and `react-dom`, and the library's `@js-temporal/polyfill`.
- The contexts sit in `src/app/`, apart from the entry point in `src/setup/`, as both
  projects have them. This prevents the import cycles that backlog item 4 describes.
- It checks React code with oxlint's `react` plugin, with `react/exhaustive-deps` on and
  `react/exhaustive-effect-dependencies` off. An effect may list a value only to run
  again, such as a retry counter. Rejected: the second rule, which needs an exception for
  each such effect, and no React checks. Agreed on 2026-12-30.

Rejected: the React rules in `browser-app.md`, which projects without React get too, and
waiting longer.

## Measurements for the lint rules

Measured on 2026-12-30 with oxlint 1.97.0:

- The lab has the plugin on, with 12 inline exceptions, all to
  `react/exhaustive-effect-dependencies`. Without them, that rule reports all 12 places
  as extra dependencies, and `react/exhaustive-deps` reports none.
- `nereus` has the plugin off. With the lab's rules it gets 48 reports. Of these,
  `react/exhaustive-deps` finds 4 effects with missing dependencies. The other rule
  finds the same 4, and 2 more that do no harm.
- The rules need tuning before a project takes them: `react/rules-of-hooks` mistakes
  Playwright's `use` in the tests of `nereus` for a hook (10 reports), and
  `react/no-unstable-nested-components` rejects functions passed as props (5 reports).
