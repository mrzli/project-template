# Queue: a time limit of 30 seconds for unit tests

From a handoff by `nereus` of 2026-12-29, whose changes the user agreed to. Branch
`unit-test-time-limit`.

## 1. The higher limit in `vitest.unit.config.ts`

- Decision: `layers/languages/typescript/vitest.unit.config.ts` sets `testTimeout: 30_000`, with a
  comment that says why: other checks may keep every processor busy, so a correct test can pass
  Vitest's default of 5 seconds. It sets `hookTimeout: 30_000` too, since hooks run under the same
  load and those of `nereus` start servers. The README's entry on the file names the limit.
- Footprint: that file, `README.md`.
- Model: a fork, since the change is a few lines in one unit.
- Status: integrated. Commit fd532ab.
- Times: started 2026-12-29 16:34, integrated 2026-12-29 16:36, 2 min since 2026-12-29 16:34; the implementer ran 0.5 min.
- Measurements: a fork on Opus 5.6; no restarts; review by Opus 5.6 in 0.6 min: no findings; first run of
  the checks passed; 83k tokens.

## 2. Backlog: checks that wait for each other

- Decision: an optional backlog item of low priority. Nothing is built.
- Footprint: `.scratch/backlog.md`.
- Status: integrated, in the commit that adds this queue. Done by the main agent as a record.
