# Queue: serve beside a server of the same checkout

Source: backlog 17, approved by the user on 2026-12-23. The branch is `serve-lock`.

## 1. Keep Vite's lock, and correct `serve`'s message and rules

- **Evidence:** two Vite 8.4.4 servers of one folder share its package cache. Each
  rewrites it with only the packages it knows, so the other's page gets 504 for a
  package that it found late. It happened with `--bypass-lock` on one server, in
  both orders, and on both servers, twice. A first trial of 8 rounds missed it,
  because both servers found the same packages.
- **Decision:** the fallback that the user approved with the recommendation. No
  server gets `--bypass-lock`. The message about a taken port no longer promises the
  other port, and says that Vite stops and gives the address when this checkout
  serves the app already. `browser-app.md` tells agents to open that address then.
  Backlog 17 is removed.
- **Dropped:** `--bypass-lock` without `--port`, built and reviewed as 896d88b, which
  was never integrated.
- **Footprint:** `run-browser.ts` and its test, `browser-app.md`,
  `.scratch/backlog.md`, the marker.
- **Depends on:** nothing.
- **Model:** a fork of the session: a few lines in one unit.
- **Status:** integrated
- **Commits:** 3181e0d, fe2fffc
- **Times:** started 2026-12-23 12:09
  Integrated 2026-12-23 12:15, 6 min since 2026-12-23 12:09. The fork's run time: 1 min for the dropped version, 1 min for
  this one.
- **Measurements:** Opus 5.6, a fork; one redo after the decision changed. Review of
  the dropped version by Opus 5.6: 0 blocking, 0 major, 1 minor, 1 nit. It did not
  find the cache problem, which an experiment showed. Review of this one by Opus 5.6:
  no findings. The first run of the required checks passed.
