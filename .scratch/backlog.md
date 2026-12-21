# Backlog

## 2. A `languages/python` layer

Python's conventions, configuration, checks for `tools/checks.json`, and
skeleton, built when the trading lab joins the template. The design is in
`.scratch/design/project-template.md`.

## 3. A `languages/cpp` layer

C++'s conventions, configuration, checks for `tools/checks.json`, and
skeleton, built when the trading app joins the template.

## 4. The trading app and the trading lab take `base`

The trading app and the trading lab add the `base` layer at their next sync
(`bin/dev add <path> base`). Until then their `tools/` point to the general
rules in `docs/conventions/shared/base/`, which they lack. After their next
sync, each also drops the lines of `tools/.gitignore` and `.gitignore` that
the template's block now holds, outside the block. Each also copies
into its own `AGENTS.md` the rule in `layers/base/AGENTS.md` that says to
read the conventions, since `add` and `sync` leave that file as it is.

## 5. `create` and `add` refuse a project name Cargo rejects

With `languages/rust` among the layers, `create` and `add` refuse a project
name that Cargo rejects, such as one with a dot or starting with a digit,
before they write anything. Today the project's `bin/dev verify` fails on it
and `create` removes the folder. The README's note on the Rust layer then
goes.

## 6. An automatic check of the Rust layer in `verify`

This repository's `verify` runs the template's verify in a new project of the
`base` and `tooling` layers only. A check of a new project that also has
`languages/rust` would catch a broken Rust layer, such as a lint that
`rustc` or Clippy no longer knows. It costs `rustup` on the machine, network
and the build time of a Cargo project.

## 7. `update-deps` raises the pinned Rust version

`bin/dev update-deps` updates only the tooling layer's packages. The version
in the Rust layer's `rust-toolchain.toml` goes stale unless someone raises it
by hand. `update-deps` would raise it too, under the same minimum release
age, and item 6's check would test the new version.

## 8. Move the design's lasting reasons into permanent docs

`.scratch/design/project-template.md` holds the design of the layers and the
commands, all of it built. Its reasons that the README and the conventions do
not state move to `docs/`, and the record goes. Item 2 then points to the new
place. It waits until `trading-data`, the template's first real project,
has shown what changes in the design.
