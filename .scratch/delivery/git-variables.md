# Queue: keep Git's variables out of the tools

Source: nereus's handoff of 2026-12-23. The user's branch is `git-variables`.

## 1. Programs that the tools start never reach a repository named by Git's variables

- **Cause:** `git rebase --exec` in a worktree, or a hook, sets `GIT_DIR`.
  The tests' `git init` and the steps of `bin/dev` inherit it, so
  `git init` works on the running repository and sets `core.bare = true` in
  its shared configuration. `create` (init, add, commit), `sync` and the
  template copy in `verify` pass the variables on too.
- **Decision:**
  - `src/dev.ts` in the tooling layer removes the variables that
    `git rev-parse --local-env-vars` lists from the environment it passes to
    everything, before it finds the checkout. A pure function in
    `src/bootstrap/` removes the given names. A failure to list them is
    reported as a problem and exits 1, like a checkout that is not found.
  - Tests make temporary repositories through one owned test helper, which runs
    Git without those variables and fails when Git fails. It serves
    `run-logged.test.ts` and `dispatch.test.ts`, also under a direct
    `bun test`.
  - A test sets `GIT_DIR` to a repository of its own and shows that the helper
    leaves it alone. Another shows that `bin/dev` drops the variables.
  - `tools/AGENTS.md` of the layer says so.
- **Known cost:** in a hook of a partial commit, `git diff --cached --check`
  reads the real index, not the hook's temporary one.
- **Reproduction:** only in a throwaway clone with a second worktree.
- **Footprint:** `layers/tooling/` (`src/dev.ts`, `src/bootstrap/`, tests,
  `sync.json`, `tools/AGENTS.md`), and the copies in `tools/`.
- **Depends on:** nothing.
- **Model:** Sonnet: cause and design are settled, but it spans the entry point,
  the bootstrap and the tests. Review on Opus.
- **Status:** integrated
- **Commits:** 9733792, dbc1c0a
- **Times:** started 2026-12-23 10:39; integrated 2026-12-23 10:44, 5 min since 2026-12-23 10:39. Implementer's run
  time: 4 min.
- **Measurements:** Sonnet 5.6; no restarts, stalls or takeovers. Review by Opus
  5.6: 0 blocking, 0 major, 1 minor (outside the diff), 0 nits; no fix rounds.
  First run of the required checks passed. 156,670 tokens.
