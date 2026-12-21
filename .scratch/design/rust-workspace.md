# Every Rust project is a Cargo workspace

Agreed with the user on 2026-12-21. The need came from `trading-data`, whose
crates sit under `apps/` and `libs/`.

## Decision

- `languages/rust` gives every project a virtual workspace: programs in
  `apps/`, shared crates in `libs/`. There is no single-crate form.
- `create` makes the root `Cargo.toml` and one starting program in
  `apps/cli/`, whose package has the project's name.
- The template's block in the root `Cargo.toml` holds the lints as
  `[workspace.lints]`, and each crate inherits them with `[lints]` and
  `workspace = true`.
- The checks cover every crate of the workspace.
- `build.warnings = "deny"` in the lint check, a documented Cargo setting,
  makes these fail: a crate that has no `[lints]` table
  (`missing_lints_inheritance`, a warning of Cargo's own), and a lint in the
  settings that is unknown, renamed or removed.
- `trading-data` is the only Rust project. Its session moves its program to
  `apps/cli/` as part of its next sync, so the template has no code for the
  move.

## Rejected

- Two forms, a single crate and a workspace: two setups to maintain, and a
  growing project would have to switch.
- `unknown_lints` and `renamed_and_removed_lints` denied at the lowest
  priority: rustc does not document that they judge only the lints passed
  after them.
- A script of the template that looks for `[lints]` in each crate, since
  Cargo reports it.

## Facts, tested with Rust 1.100.1

- Clippy with `-- -D warnings` passes with `missing_lints_inheritance`
  reported. With `--config 'build.warnings="deny"'` it fails.
- A glob in `members` fails on a folder without a `Cargo.toml`. Path
  dependencies inside the workspace become members by themselves.
- A crate that is neither a member nor a dependency is not checked, and
  nothing reports it. The check of crates against allowed uses, planned in
  `trading-data`, can catch it.
