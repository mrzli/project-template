# Oxc nested config queue

Stop the Oxc editor extension's errors about the owned `tools/.oxlintrc.json`,
from a handoff of archon. Branch: `oxc-nested-config`.

## 1. Move the root-only lint options to flags

- Decision:
  - Remove the whole `options` block from `layers/tooling/tools/.oxlintrc.json`,
    because Oxlint refuses both of its options in a nested config, which this
    file is for an editor that runs Oxlint from the project's root.
  - The lint step in `layers/tooling/tools/src/verify.ts` runs `oxlint
    --deny-warnings --type-aware
    --report-unused-disable-directives-severity=error`. Its test,
    `test/verify.test.ts`, expects that.
  - Bring this repository's own `tools/` in line with `bin/dev sync .`.
  - Correct every text that says the owned config is type-aware or that a root
    run fails on it, after running the root-run case again: `README.md`, the
    layer's `tools/AGENTS.md`, and the others a search finds, such as
    `.scratch/design/typescript-layer.md` and the TypeScript workspace layer's
    docs. Keep `--disable-nested-config` in that layer's lint check, and keep
    the rule that root runs leave `tools/` out.
  - Show on the real `tools/` code that the new flags still report a type-aware
    problem and an unused disable comment, and that `oxlint --lsp` or a run from
    a root no longer refuses the config.
- Footprint: `layers/tooling/tools/` (`.oxlintrc.json`, `src/verify.ts`,
  `test/verify.test.ts`, `AGENTS.md`), their copies in `tools/`,
  `.project-template.json`, `README.md`, the design note, possibly
  `layers/workspaces/typescript/`.
- Depends on: nothing.
- Agent: a fork of the session, since it is a small change with no open design
  question.
- Checks: `bin/dev verify`, and `bin/dev verify-layers` because `src/verify.ts`
  changes.
- Status: integrated on the branch, not on master.
- Commits: 4731eb8, ee9aec1, 947ace2, 58756d6, 882365c, 8dc214d, 98b46d1,
  a903091, bc0a0c0, 9386458.
- Times: started 2026-12-25 12:07, integrated 2026-12-25 12:17, 10 min since 2026-12-25 12:07.
- Measurements: implementer a fork on Opus 5.6, no restarts. Review by Opus 5.6:
  0 blocking, 1 major (design, open below), 3 minor; its second round: 3 nits.
  2 fix rounds, no escalation. First run of the required checks passed.

## 2. The tooling layer owns the lint step of `tools/`

- Decision, approved by the user on 2026-12-25 as the review's design finding:
  - `layers/tooling/tools/checks.json` gets the entry `"tooling"` with one step:
    name `lint`, folder `tools`, command `node_modules/.bin/oxlint
    --deny-warnings --type-aware
    --report-unused-disable-directives-severity=error`. `sync.json` of the layer
    lists `tooling` in the `fields` of `tools/checks.json`.
  - The started `src/verify.ts` loses its lint step and `lintFlags`, here and in
    the layer, so that lint runs once. The other tooling checks stay there.
  - The docs say so, including why this one check is in `checks.json`: its flags
    belong to the owned config, so a sync must bring both.
  - The README's sync section and `tools/AGENTS.md` say that a project whose
    `verify` has its own lint step for `tools/` removes it, and that one whose
    `verify` does not run `tools/checks.json` must do so.
- Footprint: `layers/tooling/` (`sync.json`, `tools/checks.json`,
  `tools/src/verify.ts`, `tools/test/verify.test.ts`, `tools/AGENTS.md`,
  `tools/docs/conventions/project.md`, comments in `tools/src/checks.ts`), their
  copies in `tools/`, tests in `tools/test/` that assume an empty
  `checks.json`, `README.md`, `.scratch/design/`, `.scratch/backlog.md`.
- Depends on: 1.
- Agent: Sonnet, since the design is settled but it spans the layer, its copies
  and the docs. Reviewed on Opus.
- Checks: `bin/dev verify` and `bin/dev verify-layers`.
- Afterward: handoffs for `trading-app` (run `tools/checks.json`), and for
  `nereus`, `trading-data`, `trading-lab` and `mrzli-jslib/.meta` (remove their
  own lint step of `tools/`; keep the flags where a separate lint or fix command
  needs them).
- Status: integrated on the branch, not on master.
- Commits: 0bf8075, 43f1b7a, 57bb055, 990be62, 464a5ee, 84e4274.
- Times: started 2026-12-25 12:42, integrated 2026-12-25 12:46, 4 min since 2026-12-25 12:42.
- Measurements: implementer Sonnet, 171,363 tokens, 4 min run time, no
  restarts. Review by a fresh agent on Opus (version not reported): 0 blocking,
  0 major, 1 minor, 2 nits, 1 fix round, no escalation. First run of the
  required checks after the sync failed on 2 tests.
