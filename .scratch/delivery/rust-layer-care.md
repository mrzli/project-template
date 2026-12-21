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
- **Status:** in progress.
- **Times:** started 2026-12-21 20:12.

## 2. `update-deps` raises the pinned Rust version (backlog 7)

- **Decision:** `update-deps` also moves the version in
  `layers/languages/rust/rust-toolchain.toml` to the newest stable release
  that is at least as old as the tooling layer's `minimumReleaseAge`, from a
  source that Rust documents. `--check` reports it like the other pins. When
  the version changes, item 1's check passes before anything is committed.
- **Footprint:** as item 1, and the Rust layer.
- **Depends on:** 1.
- **Status:** agreed.

## 3. `create` and `add` refuse a name Cargo rejects (backlog 5)

- **Decision:** with `languages/rust` among the layers, both refuse a project
  name, and `create` a description, that would break `Cargo.toml`, before
  they write anything, with a message that says what is wrong. The README's
  note on it goes.
- **Footprint:** as item 1.
- **Depends on:** 2.
- **Status:** agreed.
