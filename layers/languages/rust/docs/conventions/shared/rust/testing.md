The template in mrzli/project-template owns this file, and its sync copies it here. Edit it there, in `layers/languages/rust/docs/conventions/shared/rust/`, not in this project.

# Rust testing

These rules add to the general testing rules in
`docs/conventions/shared/base/testing.md` at the project's root, and do not
repeat them.

## Where tests go

- `cargo test` runs the tests, also the examples in doc comments.
- A source file's unit tests are in a `#[cfg(test)] mod tests` at the end of
  that file, which starts with `use super::*;`. This module is the file's one
  place for its tests, so it can also test private functions that have cases
  of their own.
- Integration tests are in `tests/` and use only the crate's public
  interface. A binary is tested by running it: the test starts the built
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
- Rust creates no test at runtime, so a table of cases runs in one test
  function. The table is a `const EXAMPLES: &[Example]`, where `Example` has
  `description`, `input` and `expected` fields. Each assertion passes the
  case's `description` as its message, so a failure names the case.
- Write the action as `let actual = function(...);` and then check `actual`.
  Check an error's variant with `matches!`, and its exact message through
  `to_string()`.

```rust
#[cfg(test)]
mod tests {
    use super::*;

    mod parse_price {
        use super::*;

        mod valid {
            use super::*;

            struct Example {
                description: &'static str,
                input: &'static str,
                expected: i64,
            }

            const EXAMPLES: &[Example] = &[
                Example {
                    description: "a whole price",
                    input: "12",
                    expected: 1_200,
                },
                Example {
                    description: "a price with cents",
                    input: "1.05",
                    expected: 105,
                },
            ];

            #[test]
            fn parses_each_example() {
                for example in EXAMPLES {
                    let actual = parse_price(example.input).map(|price| price.cents());
                    assert_eq!(
                        actual.ok(),
                        Some(example.expected),
                        "{}",
                        example.description
                    );
                }
            }
        }

        mod invalid {
            use super::*;

            #[test]
            fn rejects_a_negative_price() {
                let actual = parse_price("-1");
                let error = actual.unwrap_err();
                assert!(matches!(error, PriceError::Negative { .. }));
                assert_eq!(error.to_string(), "'price' must not be negative, got \"-1\"");
            }
        }
    }
}
```
