use std::io::{self, Write};
use std::process::ExitCode;

fn main() -> ExitCode {
    let mut stdout = io::stdout().lock();
    match greet(&mut stdout, env!("CARGO_PKG_NAME")) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}

// Writes the greeting of the program called name.
fn greet(out: &mut impl Write, name: &str) -> io::Result<()> {
    writeln!(out, "Hello from {name}.")
}

#[cfg(test)]
mod tests {
    use rstest::rstest;

    use super::*;

    mod greet {
        use super::*;

        #[rstest]
        #[case::a_plain_name("tool", "Hello from tool.\n")]
        #[case::a_name_with_a_hyphen("my-tool", "Hello from my-tool.\n")]
        fn writes_the_greeting(#[case] name: &str, #[case] expected: &str) {
            let mut actual = Vec::new();
            greet(&mut actual, name).unwrap();
            assert_eq!(String::from_utf8(actual).unwrap(), expected);
        }
    }
}
