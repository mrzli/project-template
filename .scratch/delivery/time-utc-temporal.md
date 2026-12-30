# Queue: time in UTC, and Temporal in place of `Date`

From the handoff of nereus, 2026-12-30, whose two rules the user approved there
and asked for in the template. Branch `time-utc-temporal`. The three items go to
one agent in order. Model: the middle tier, since the design is settled but the
work spans several units. Reviews run on the most capable tier.

## 1. The rule of UTC, for every language

- In "Data and state" of `layers/base/docs/conventions/shared/base/code-style.md`:
  a program stores, compares and calculates with moments in UTC, or as a count
  since 1970. Only text that a person reads is in a local time zone, and it is
  made at the last step.
- In the rule on effects in "Design" there, the time zone and the language of the
  person are among the values read once near the entry point and passed down.
- Footprint: that file and its copy in `docs/conventions/shared/base/`.
- Depends on: none.
- Status: integrated. Started: 2026-12-30 14:52.
- Commits: e7a7ed6, c31209d.

## 2. The tools without `Date`

- `layers/tooling/tools/tsconfig.json` gets `"lib": ["es2025", "esnext.temporal"]`.
  Not `tsconfig.base.json`: code for a browser extends it, and must not see a
  global `Temporal` that some browsers lack.
- `DevInput.now` stays a count of milliseconds since the epoch. Projects own
  files that fill it, such as `tools/test/fake-input.ts`, so another type would
  break each of them at its next sync.
- `dev.ts` reads `Temporal.Now.instant().epochMilliseconds`. `run-logged.ts` and
  `log-files.ts` take a `Temporal.Instant`. The logs keep their exact names: the
  text needs `fractionalSecondDigits: 3`, because an instant's text otherwise
  leaves out zero milliseconds. A test covers a start on a whole second.
- This repository's own `tools/src/rust-version.ts` and all tests follow. A
  release date that is no real day must not newly make `rust-version.ts` throw.
- Footprint: `layers/tooling/tools/`, `tools/`.
- Depends on: 1, for the order of syncs only.
- Status: integrated.
- Commits: bf6466a, 242dc28, 3a6be7f, 2c3601a, and the sync a62bbd8.

## 3. The rule of Temporal, and its lint

- In `layers/languages/typescript/docs/conventions/shared/typescript/code-style.md`:
  use Temporal, never `Date`. Code that runs in a browser, also a library that may
  run there, imports `Temporal` from `@js-temporal/polyfill`, until Temporal is
  common in all browsers, also when most already have it. Code that only Node or
  Bun runs uses the global. The exception is an interface that only takes or
  gives a `Date`, such as one of Node: convert right there, with a lint comment
  that gives the reason. A count of milliseconds is fine as a plain number.
- The effects listed there and in `.oxlintrc.base.json` have `Temporal.Now` in
  place of `Date.now`.
- `.oxlintrc.base.json` refuses `Date` as a value with `no-restricted-globals` and
  as a type with `typescript/no-restricted-types`. Both were tried with the
  repository's Oxlint on 2026-12-30 and report it. The doc says what enforces it.
- `layers/apps/browser/tsconfig.node.base.json` gets
  `"lib": ["es2025", "esnext.temporal"]`.
- Footprint: `layers/languages/typescript/`, its copies in `layers/tooling/tools/`
  and `tools/`, `layers/apps/browser/`.
- Depends on: 2, since the lint would refuse the tools' `Date`.
- Status: integrated.
- Commits: 064b6c0, 2bcf363, 20d1348, 621ba86, and the sync a62bbd8.

## Times and measurements, for the three items together

- Integrated: 2026-12-30 14:57, 5 min since 2026-12-30 14:52. The implementer ran for 260 s.
- Implementer: Sonnet 5.6, 146,280 tokens, no restarts. Its first run of the
  checks failed on the format of two files. Review: Opus 5.6, about 1 minute,
  0 blocking, 0 major, 2 minor, 1 nit, one fix round.
- `bin/dev verify` and `bin/dev verify-layers` passed on the final tree.
