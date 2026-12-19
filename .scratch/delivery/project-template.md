# Queue: the rename to project-template

Work from the hub session of the effort that turns this repository into a
general project template. The repository was renamed from `project-tooling`
to `project-template` (GitHub `mrzli/project-template` and the folder).

## 1. Text in line with the new name

- **Decision:** text that names this repository says `project-template` and
  `mrzli/project-template`, describing only what exists today:
  - the headings of `README.md` ("# Project Template") and `AGENTS.md`
    ("# project-template");
  - the header comment `Copied from mrzli/project-tooling by its sync. Edit it
    there.` in every file under `template/` and its copies in `bin/dev` and
    `tools/`;
  - `tools/AGENTS.md` and `template/tools/AGENTS.md`, where they name the
    repository;
  - `tools/package.json`'s `name`, `project-tooling-tooling` to
    `project-template-tooling` (what `{{name}}-tooling` gives), and
    `tools/bun.lock` to match.
- **Unchanged:** names that other projects rely on, which the template's
  design settles: the marker file `tools/project-tooling.json`, the sync
  branch `sync-project-tooling-<commit>`, the sync commit message, and the
  variable `PROJECT_TOOLING_RESTARTED`. Text that mentions them stays.
- **Model:** the cheapest tier, a plain text rename.
- **Footprint:** `README.md`, `AGENTS.md`, `bin/dev`, `tools/**`,
  `template/**`.
- **Depends on:** nothing.
- **Status:** integrated.
- **Commits:** c8c3b21, 32272e8, 1e623a0.
- **Times:** started 2026-12-19 16:42, integrated 2026-12-19 16:46, 4 min; implementer 182 s.
- **Measurements:** Haiku implementer, no restarts or takeovers; Sonnet review: none; Opus review-code: 1 minor (commit message described the prefix wrongly), missed by Sonnet, fixed by rewording; first verify failed one test (a wrong fixture edit, reverted); 95,880 implementer tokens, 61,092 Opus review tokens.

## 2. Backlog item for a rename command

- **Decision:** add the hub's approved item to `.scratch/backlog.md`.
- **Done in the foreground:** a work-in-progress record.
- **Status:** integrated.
