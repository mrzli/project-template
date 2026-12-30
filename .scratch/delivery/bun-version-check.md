# Queue: a check of the Bun version, and `Date` through a global object

Suggested by the session of `trading-data`, and agreed by the user on
2026-12-30. Branch `bun-version-check`.

## 1. Report a Bun that is too old

- The tools use the global `Temporal`. Bun 1.4.0 has it and 1.3.14 does not,
  found by running both on 2026-12-30. An older Bun fails in every logged
  command with an unclear error.
- `src/dev.ts` in `layers/tooling/tools/` checks the version first, before the
  install and every command. When Bun is older than 1.5.0, it prints one message
  to standard error that names the version found, the version needed and how to
  update, and exits 1.
- The minimum is 1.5.0, by the user's decision: the projects already use it.
- The decision is a pure function in `src/bootstrap/`, which gets the version
  and returns the message or `undefined`. Versions are compared with
  `Bun.semver`. The minimum is one named constant whose comment gives the reason.
- `tools/AGENTS.md`, "How bin/dev starts", describes the step.
- Footprint: `layers/tooling/tools/`, and its copies in `tools/`.
- Depends on: none.
- Model: a fork, since the change is small and settled.
- Status: integrated. Started: 2026-12-30 15:10.
- Commits: 509e094, 25be355, 62c716f, 9576ff4, and the sync baa0ed5.

## 2. Refuse `Date` reached through a global object

Reported by the session of `mrzli-jslib`, and agreed by the user on 2026-12-30.

- `no-restricted-globals` in `layers/languages/typescript/.oxlintrc.base.json`
  takes `checkGlobalObject: true`, so that it also refuses `globalThis.Date`,
  `window.Date` and `self.Date`. The type `globalThis.Date` and
  `globalThis.Temporal.Now` still pass, and the TypeScript code style says so.
- Footprint: `layers/languages/typescript/`, and its copies in
  `layers/tooling/tools/` and `tools/`.
- Depends on: 1, since both sync the copies. The same fork does both.
- Status: integrated.
- Commits: 5074856, 1919159, a3e2e45, 4b70541, 8fd1f0d, and the sync baa0ed5.

## Times and measurements, for both items together

- Integrated: 2026-12-30 15:15, 5 min since 2026-12-30 15:10. The fork ran for 167 s, and 45 s for the fixes.
- Implementer: a fork on Opus 5.6, no restarts. Its first run of the checks
  passed. Review: Opus, 50 s, 0 blocking, 0 major, 3 minor, 1 nit, one fix
  round that applied the suggestions.
- `bin/dev verify` and `bin/dev verify-layers` passed on the final code.
