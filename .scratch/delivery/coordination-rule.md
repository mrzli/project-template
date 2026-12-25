# Queue: coordination rule

## 1. Say where work for the libraries goes

- **Decision:** add a section "Coordinating with other projects" to the root
  `AGENTS.md`, between "Rules" and "Checks", with this text: "Send work for
  `mrzli-jslib/.meta` or any `@mrzli-jslib/*` library to the one session in
  their parent folder, `~/projects/personal/mrzli-jslib`, never to a session
  in `.meta` or in a library. That session owns all of those repositories,
  although the folder itself is not a Git repository. If it is not running,
  write the handoff for that folder." Remove the sentence in backlog item 9
  that says the same, so the rule is in one place.
- **Model:** a fork on the session's model, because the change is small.
- **Footprint:** `AGENTS.md`, `.scratch/backlog.md`.
- **Depends on:** nothing.
- **Status:** integrated.
- **Commits:** `21a13dd`.
- **Times:** started 2026-12-25 19:00, integrated 2026-12-25 19:01, 1 min since 2026-12-25 19:00.
- **Measurements:** implementer Opus 5.6 (fork), no restarts; review on Opus:
  1 nit, in the commit message, applied as suggested; first checks passed.
