# Queue: a check of the Bun version when `bin/dev` starts

Suggested by the session of `trading-data`, and agreed by the user on
2026-12-30. Branch `bun-version-check`.

## 1. Report a Bun that is too old

- The tools use the global `Temporal`. Bun 1.4.0 has it and 1.3.14 does not,
  found by running both on 2026-12-30. An older Bun fails in every logged
  command with an unclear error.
- `src/dev.ts` in `layers/tooling/tools/` checks the version first, before the
  install and every command. When Bun is older than 1.4.0, it prints one message
  to standard error that names the version found, the version needed and how to
  update, and exits 1.
- The decision is a pure function in `src/bootstrap/`, which gets the version
  and returns the message or `undefined`. Versions are compared with
  `Bun.semver`. The minimum is one named constant whose comment gives the reason.
- `tools/AGENTS.md`, "How bin/dev starts", describes the step.
- Footprint: `layers/tooling/tools/`, and its copies in `tools/`.
- Depends on: none.
- Model: a fork, since the change is small and settled.
- Status: in progress. Started: 2026-12-30 15:10.
