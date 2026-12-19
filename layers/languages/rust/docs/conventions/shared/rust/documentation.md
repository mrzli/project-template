The template in mrzli/project-template owns this file, and its sync copies it here. Edit it there, in `layers/languages/rust/docs/conventions/shared/rust/`, not in this project.

# Rust documentation

These rules add to the general documentation rules in
`docs/conventions/shared/base/documentation.md` at the project's root, and do
not repeat them.

## Doc comments

Every public item of a library crate has a `///` doc comment, and the crate
has a `//!` comment at the top of `lib.rs` that says what it is for. A crate
that is only a binary needs them only where a comment says what the code
cannot, as the general code style's comments rule says. A doc comment says:

- what the item does, in its first sentence, which rustdoc shows in lists,
- when it returns an error, under `# Errors`,
- when it panics, under `# Panics`. Clippy asks for it on any public
  function that can panic, such as through `expect`. State the guarantee
  that would have to break,
- a short example, under `# Examples`, in a code block that `cargo test`
  compiles and runs. A line that starts with `# ` runs but is hidden from
  the rendered docs, such as the example's imports.

Leave out a section that does not apply. Do not restate the parameters' and
return value's types, which the signature states.

```rust
/// Parses a price written in whole units with up to two decimals.
///
/// # Errors
///
/// Returns `PriceError::Negative` when the price is below zero, and
/// `PriceError::Format` when the text is not a number with up to two
/// decimals.
///
/// # Examples
///
/// ```
/// # use prices::{parse_price, PriceError};
/// let price = parse_price("1.05")?;
/// assert_eq!(price.cents(), 105);
/// # Ok::<(), PriceError>(())
/// ```
pub fn parse_price(text: &str) -> Result<Price, PriceError> {
```

Clippy's `pedantic` group reports a public function without its `# Errors`
or `# Panics` section, with `missing_errors_doc` and `missing_panics_doc`.
That a public item has a comment, and its example, are review checks.

## A program's help

A command-line program's `--help` describes its commands and options, and the
README describes the same. A change to an option updates both.
