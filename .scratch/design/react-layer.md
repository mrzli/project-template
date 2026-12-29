# The React layer

Under discussion since 2026-12-29. Only what "Agreed" lists is decided.

## Agreed

- Build `apps/react` now, on top of `apps/browser`. `nereus` is the second React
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

Rejected: the React rules in `browser-app.md`, which projects without React get too, and
waiting longer.

## Open

- How a project gets a React page, since two layers may not start the same path in
  `apps/web/`.
- Whether Tailwind, the controls library and `resolve.dedupe` belong to it.
- `react/exhaustive-effect-dependencies`, and where the contexts sit, both in backlog
  item 4.
