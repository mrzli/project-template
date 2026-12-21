The template in mrzli/project-template owns this file, and its sync copies it here. Edit it there, in `layers/languages/rust/docs/conventions/shared/rust/`, not in this project.

# Rust testing

These rules add to the general testing rules in
`docs/conventions/shared/base/testing.md` at the project's root, and do not
repeat them.

## Where tests go

- `cargo test --workspace` runs the tests of every crate, also the examples
  in a library's doc comments.
- A source file's unit tests are in a `#[cfg(test)] mod tests` at the end of
  that file, which imports `use super::*;`. This module is the file's one
  place for its tests, so it can also test private functions that have cases
  of their own.
- Integration tests are in `tests/` in the crate's folder and use only the
  crate's public interface. A binary is tested by running it: the test starts the built
  program, whose path Cargo gives in `env!("CARGO_BIN_EXE_<name>")`, with
  `std::process::Command`, and checks its exit code, its output and the
  files it writes.
- A test that touches files works in a temporary folder of its own, which it
  removes, and never in the repository or a shared path.

## How tests are written

- Inside `mod tests`, one nested module per function under test, named after
  it, holds that function's tests, such as `mod parse_price`. Its test
  functions are named in `snake_case` after what they check, such as
  `rejects_a_negative_price`.
- A function's valid and invalid cases sit in nested modules `valid` and
  `invalid`.
- A table of cases gives each case its own test, with `rstest`, which the
  crate's `Cargo.toml` takes from the workspace with
  `rstest.workspace = true` under `[dev-dependencies]`. The test function is
  marked
  `#[rstest]` and takes the case's values as parameters marked `#[case]`,
  usually its input and its expected result. Each case is a
  `#[case::description(...)]` attribute above the function, with the values
  in order, and its description in `snake_case` names the test, so a failure
  names the case.
- Write the action as `let actual = function(...);` and then check `actual`.
  Check an error's variant with `matches!`, and its exact message through
  `to_string()`.

```rust
#[cfg(test)]
mod tests {
    use rstest::rstest;

    use super::*;

    mod parse_price {
        use super::*;

        mod valid {
            use super::*;

            #[rstest]
            #[case::a_whole_price("12", 1_200)]
            #[case::a_price_with_cents("1.05", 105)]
            fn parses_the_price(#[case] input: &str, #[case] expected: i64) {
                let actual = parse_price(input).unwrap();
                assert_eq!(actual.cents(), expected);
            }
        }

        mod invalid {
            use super::*;

            #[test]
            fn rejects_a_negative_price() {
                let actual = parse_price("-1");
                let error = actual.unwrap_err();
                assert!(matches!(error, PriceError::Negative { .. }));
                assert_eq!(
                    error.to_string(),
                    "'price' must not be negative, got \"-1\""
                );
            }
        }
    }
}
```
