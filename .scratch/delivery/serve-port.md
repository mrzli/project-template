# Queue: a preferred port for `serve`

Source: backlog 15, proposed by nereus and approved by the user on 2026-12-23.
The user's branch is `serve-port`.

## 1. `serve <folder> [--port <port>]` in the `apps/browser` layer

- **Decision:**
  - The option is `--port <port>` after the folder, a whole number from 1024 to
    65535. Anything else is a usage error, exit 2.
  - A free port is used as given. When it is taken, `serve` uses another free port
    and prints on standard error that the wanted one is taken and that data stored
    in the browser for its address does not show at the new one. Vite must not clear
    that message from the terminal.
  - Without the option the port stays random. `--strictPort` stays.
  - The layer's `browser-app.md` describes it. Backlog 15 is removed.
- **Footprint:** `layers/apps/browser/tools/` (`src/browser/`, its tests),
  `docs/conventions/shared/browser-app/browser-app.md` there, `.scratch/backlog.md`,
  and the marker.
- **Depends on:** nothing.
- **Model:** Haiku: contained in one program, with no design question open. Reviews
  by Sonnet, then Opus, as the trial of middle-tier reviews asks.
- **Status:** integrated
- **Commits:** 4f6d08e..778b6e1, and the README fix after them
- **Times:** started 2026-12-23 11:05
  Integrated 2026-12-23 11:14, 9 min since 2026-12-23 11:05. Implementer's run time: 8 min.
- **Measurements:** Haiku 5.5; no restarts, stalls or takeovers. The first run of
  `verify-layers` failed twice, on format and types. Review by Sonnet 5.6: 0
  blocking, 0 major, some minor and nits, one fix round. Review by Opus 5.6: 0
  blocking, 0 major, 1 minor that the first review left open (a stale README line,
  fixed), 0 nits. 145,044 tokens for the implementer.
