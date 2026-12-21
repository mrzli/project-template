# Queue: care for the Rust layer

Backlog items 6, 7 and 5, agreed with the user on 2026-12-21, in this order.
One agent does them as a chain, on the most capable model, since the first
two leave design open and all three change the commands and the README.

## 1. A command that tests the language layers (backlog 6)

- **Decision:** a command of its own, `bin/dev verify-layers`, not a part of
  `bin/dev verify`, since it needs rustup, network and build time. It
  creates a throwaway project with every layer under `.scratch/temp/`, as
  `create` would, runs that project's `bin/dev verify`, removes it, and
  exits with the status. AGENTS.md's "Checks" requires it for a change to a
  language layer or to how the layers' checks run.
- **Footprint:** `tools/src`, `tools/test`, `README.md`, `AGENTS.md`,
  `tools/docs/conventions/project.md`, `.scratch/backlog.md`.
- **Depends on:** nothing.
- **Status:** integrated.
- **Times:** started 2026-12-21 20:12.
- **Commits:** b667ef4.
- **Integrated:** 2026-12-21 20:22, with the whole chain.

## 2. `update-deps` raises the pinned Rust version (backlog 7)

- **Decision:** `update-deps` also moves the version in
  `layers/languages/rust/rust-toolchain.toml` to the newest stable release
  that is at least as old as the tooling layer's `minimumReleaseAge`, from a
  source that Rust documents. `--check` reports it like the other pins. When
  the version changes, item 1's check passes before anything is committed.
- **Footprint:** as item 1, and the Rust layer.
- **Depends on:** 1.
- **Status:** integrated.
- **Commits:** 547058e, 3c677a2.
- **Integrated:** 2026-12-21 20:22, with the whole chain.

## 3. `create` and `add` refuse a name Cargo rejects (backlog 5)

- **Decision:** with `languages/rust` among the layers, both refuse a project
  name, and `create` a description, that would break `Cargo.toml`, before
  they write anything, with a message that says what is wrong. The README's
  note on it goes.
- **Footprint:** as item 1.
- **Depends on:** 2.
- **Status:** integrated.
- **Commits:** 90e73af, 3c677a2.
- **Integrated:** 2026-12-21 20:22, with the whole chain.

## Measurements of the chain

One implementer on Opus, about 10 minutes, no restarts. Its review by a fresh
agent on Opus: 0 blocking, 0 major, 5 minor, 3 nits, one fix round.
`bin/dev verify` failed once on lint for item 3, then passed.

## 4. Every Rust project is a workspace, and stale lints fail the checks

- **Decision:** as in `.scratch/design/rust-workspace.md`. It replaces a first
  version of the lint check that relied on undocumented behavior (e297439,
  not integrated).
- **Footprint:** `layers/languages/rust/`, `tools/`, `README.md`,
  `AGENTS.md`, `docs/architecture.md`.
- **Depends on:** 1 to 3.
- **Status:** integrated.
- **Times:** started 2026-12-21 20:42.

## 5. `add` checks Cargo's name rules only when it uses the name

- **Decision:** `add` refuses a project name only when it would write a
  `Cargo.toml` that takes the name. It says nothing otherwise. With a root
  `Cargo.toml` of the project's own, `add` writes no starting program.
- **Footprint:** as item 4.
- **Depends on:** 4, in one chain.
- **Status:** integrated.
- **Commits:** item 4: c927c4b, 4dc5a67, c72c68d, 7f21e03. Item 5: 9db4a2b,
  c72c68d.
- **Integrated:** 2026-12-21 20:51, with item 4.
- **Measurements:** one implementer on Opus, about 8 minutes, no restarts.
  Its review by a fresh agent on Opus: 0 blocking, 1 major, 3 minor, 1 nit,
  one fix round. The main agent reviewed the fixes and had one rule corrected
  (7f21e03).
