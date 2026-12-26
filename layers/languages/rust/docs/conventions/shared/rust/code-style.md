The template in mrzli/project-template owns this file. Edit it there, in `layers/languages/rust/docs/conventions/shared/rust/`, not in this copy, which a sync overwrites.

# Rust code style

These rules apply to all Rust code. They add to the general code style in
`docs/conventions/shared/base/code-style.md` at the project's root, and do
not repeat it. The compiler, Clippy and rustfmt enforce some of them, as each
section says. The rest are review checks.

## Tools

- The crates use the newest Rust edition. `rust-toolchain.toml` pins the
  toolchain, so every machine checks with the same compiler and Clippy.
- rustfmt formats the code, with the settings in `rustfmt.toml`. The checks
  run `cargo fmt --all --check`, which covers every crate of the workspace.
- The checks run Clippy on every crate of the workspace and all its targets,
  also the tests, with Cargo's `build.warnings` setting at `deny`, so a
  warning fails them as an error does. This includes the warning on a lint
  in the settings that is unknown, renamed or removed.
- The lints sit in `[workspace.lints]`, in the template's block at the end
  of the root `Cargo.toml`, which the template's sync keeps current: they
  deny `unsafe_code`, turn on Clippy's `pedantic` group as warnings, and warn
  on `allow_attributes`, `allow_attributes_without_reason` and
  `mod_module_files`.
- Silence a lint only on the smallest item that needs it, with
  `#[expect(lint, reason = "…")]`, never with `#[allow]` or for the whole
  crate. `expect` reports when the lint no longer fires, so a stale exception
  does not stay.
- Use no `unsafe` code. A project that needs it says why in its own
  conventions, allows it only on the smallest item that needs it, with
  `#[expect(unsafe_code, reason = "…")]`, keeps each `unsafe` block small,
  and gives it a `// SAFETY:` comment on why it is sound.

The `unsafe_code` lint denies `unsafe` code, `allow_attributes` reports an
`#[allow]`, and `allow_attributes_without_reason` reports an `#[expect]`
without a `reason`. That an exception sits on the smallest item is a review
check.

## Crates

- The project is one Cargo workspace. The root `Cargo.toml` has a
  `[workspace]` table and no package of its own.
- Each program is a crate of its own in a folder below `apps/`, and each
  library that the project's crates share is a crate of its own in a folder
  below `libs/`. The folder sits there directly, such as `libs/settings/`, or
  in a group, such as `libs/data/core/`.
- The name of a crate in `libs/` is its whole path below `libs/`, joined with
  hyphens, without exceptions, such as `settings` in `libs/settings/` and
  `data-core` in `libs/data/core/`.
- `members` in the root `Cargo.toml` lists each crate's folder. It uses no
  glob, such as `libs/*`, which fails on a folder without a `Cargo.toml`.
- Each crate's `Cargo.toml` inherits the workspace's lints:

  ```toml
  [lints]
  workspace = true
  ```

- What the crates share is written once in the root `Cargo.toml`: the
  version, the edition and `publish` in `[workspace.package]`, which a crate
  takes with `edition.workspace = true`, and the version of a dependency that
  several crates use in `[workspace.dependencies]`, which a crate takes with
  `rstest.workspace = true`. `rstest` is there from the start, for the tests
  of every crate.

Cargo's `missing_lints_inheritance` lint reports a crate with no `[lints]`
table, and `unused_workspace_dependencies` a dependency in
`[workspace.dependencies]` that no crate takes. The lint check then fails.
These are review checks:

- A crate whose `[lints]` table has lints of its own in place of
  `workspace = true`, which Cargo takes as a choice.
- A crate that is in neither `members` nor a member's dependencies. The
  checks skip it, and nothing reports it.
- A crate in `libs/` whose name is not its path below `libs/`, joined with
  hyphens.

## Errors

- A function that can fail returns `Result`. Input that the program does not
  control, such as a file, an argument or another program's output, never
  makes it panic.
- A panic is a bug. Use `unwrap`, `expect` or indexing that can panic only
  where the code itself guarantees the value, and give `expect` a message
  that states that guarantee. Tests may use `unwrap`.
- Each module that fails defines its error type: an `enum` with one variant
  per way it fails, carrying the values that explain it, such as the path,
  the line and the text it could not read. It implements `Display` and
  `std::error::Error`, and `source()` returns the error it wraps.
- Add context where an error crosses into a module that knows more, with
  `map_err` into that module's variant. Use `?` with a `From` conversion only
  when the conversion loses no context.
- Only the binary's `main` turns an error into a message and an exit code.
  It prints the error and each of its sources. Erasing the error's type,
  such as with `Box<dyn Error>`, happens only there.
- An error's message follows the general code style's rule on invalid
  input.

## Types and data

- Wrap a value whose role or rules differ from its plain type in a type of
  its own, such as `struct Price(i64)`, with a private field. Its constructor
  checks the rules and returns `Result`, so that every value of the type is
  valid. Parse input into such types where it enters, and pass the types on.
- A value that must be exact, such as a price or an amount of money, is not
  a float. Store it as an integer in a fixed unit, or as a decimal type.
- Convert between number types with `From` or `TryFrom`, not with `as`,
  which can truncate or change the sign without notice. Use checked
  arithmetic, such as `checked_add`, where a value can overflow.
- A closed set is an `enum`. A `match` over an `enum` of the crate names
  every variant, with no `_` arm, so that a new variant makes the compiler
  report each `match` that misses it.
- Take a borrowed form when a function only reads a value: `&str`, `&[T]`
  and `&Path` rather than `&String`, `&Vec<T>` and `&PathBuf`. Take
  ownership when the function keeps the value.
- A function takes `&mut` only for a value whose purpose is to be written,
  such as a buffer or a writer. It does not change other arguments.
- Options that may be left unset are a struct of `Option` fields, apart from
  the complete settings struct the code takes. One function builds the
  complete settings from the options and the defaults.
- A file format is a set of types of its own, apart from the types the code
  works with, and converted to and from them in one place. Reading a file
  rejects unknown fields, with `#[serde(deny_unknown_fields)]` when the
  format uses serde. A format others read carries a version.
- Write a file that others read so that they never see it half written:
  write a temporary file in the same folder, flush it with `sync_all`, then
  rename it over the target. Then open the folder and call `sync_all` on
  it, so that the rename survives a crash.

Clippy's `pedantic` group reports casts that can truncate or lose the sign,
such as `cast_possible_truncation` and `cast_sign_loss`. A `match` with no
`_` arm makes the compiler report a missing variant.

## Effects

- Only `main` reads process state, such as `std::env::args`, environment
  variables, the working folder and the clock, and passes the values down.
- A unit that writes output takes a writer, such as `&mut impl Write`, rather
  than printing with `println!`. A unit that reads the time takes the time,
  or a function that gives it.

## Names

- Follow the Rust API Guidelines' naming: `snake_case` for functions,
  variables and modules, `UpperCamelCase` for types and traits, and
  `SCREAMING_SNAKE_CASE` for constants.
- A conversion's name says its cost: `as_` for a cheap borrowed view, `to_`
  for a new value, and `into_` for one that consumes the original. A getter
  has no `get_` prefix. A function that can fail says so in its return type,
  `Result` or `Option`, and needs no suffix.
- Name a type parameter after what it holds, such as `Item` or `Key`, in
  `UpperCamelCase` without a prefix. Here Rust differs from the TypeScript
  rules' `TItem`: Rust names its type parameters as it names its types. Name
  a lifetime after what it borrows from, such as `'input`. One letter is fine
  for either where it is clear, as the general code style says.

## Modules

- A module is a file. A module with submodules is `name.rs` beside a folder
  `name/`, not `name/mod.rs`.
- Keep items private. Use `pub(crate)` for what other modules of the crate
  use, and `pub` only for a library crate's public interface.
- A module's interface is what it makes visible. Code outside a module uses
  that interface, re-exported with `pub use` where it reads better, and not
  the items of the module's private submodules.
- Name each import. Use no glob imports, such as `use module::*`, except
  `use super::*;` in a test module.
- Order a file top-down by use: its public items first, then the private
  functions they call, and the test module last.

Clippy enforces the glob imports with `wildcard_imports`, in its `pedantic`
group, and a module's file with `mod_module_files`, which reports a
`mod.rs`.

## Dependencies

- Commit `Cargo.lock`, which the whole workspace shares.
- Turn off a dependency's default features when the crate uses few of them,
  and turn on only the features it uses.
