The template in mrzli/project-template owns this file, and its sync copies it here. Edit it there, in `layers/base/docs/conventions/shared/base/`, not in this project.

# Testing

These rules apply to the tests of every project. The rules of a language
say where its tests go, how they run and how they are written in that
language.

## Where tests go

- A source file's behavior is tested in exactly one place, named after the
  file, where the language's rules put it.
- A test file tests only its own source file. A helper's cases are never
  tested through another file's tests.
- A helper with cases of its own, such as branches, edge cases or errors, or
  with more than one caller, gets its own tests. A trivial helper, whose
  cases its caller fully determines, is covered by its caller's tests, which
  do not target it.
- A file without behavior, such as a file of plain constants or one that
  only gathers exports, has no tests.
- Code under test gains no code, parameter, optional input or export that
  exists only for tests. Make it testable by passing in what it uses, such
  as a random number source.

## Running tests

- The project's full check, such as `bin/dev verify`, runs the unit tests.
  A kind of test that must run separately, such as benchmarks or slow
  integration tests, gets its own command, and only once that kind exists.
- Benchmarks run on demand. They have no thresholds and are not part of the
  full check.

## What a test covers

- Every part of a unit's interface gets tests, and so does meaningful logic
  behind it.
- Tests check what a caller sees, through the unit's interface, not how the
  code works. They do not restate the implementation. Expected results come
  from the requirements or known examples.
- A bug fix comes with a test that fails without the fix.
- Cover the edge cases a caller can reach: empty input, bounds, invalid input
  and the errors it gives.

## How tests are written

- Group a file's tests under the name of the source file, then under the
  name of each function or type under test. Name each case in plain words
  after what it checks.
- Cases that share their setup, action and check, and differ only in inputs,
  conditions or expected results, form a table: a list of typed cases with
  a description, an input and an expected result. Run the table in a loop,
  with one named test per case, its description as the name. Write the
  description by hand, not by printing the input.
- Write tests for different scenarios as individually named tests. Never
  force materially different scenarios into a table.
- When a function has both valid and invalid input, group its tests by the
  two outcomes.
- Store the result of the action, then check it. For an error, check its
  kind and its exact message.
- A test passes in what the code would read from outside, such as a fixed
  value in place of a random one or the current time.
- A test's helpers sit in its file. Helpers that several test files share go
  in a file of their own among the tests.
