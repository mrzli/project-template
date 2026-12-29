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

Rejected: the React rules in `browser-app.md`, which projects without React get too, and
waiting longer.

## Open

- Whether Tailwind, the controls library and `resolve.dedupe` belong to it.
- `react/exhaustive-effect-dependencies`, and where the contexts sit, both in backlog
  item 4.
