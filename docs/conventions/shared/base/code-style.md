The template in mrzli/project-template owns this file. Edit it there, in `layers/base/docs/conventions/shared/base/`, not in this copy, which a sync overwrites.

# Code style

These rules apply to the code of every project, in any language. The rules
of a language, in its own folder under `docs/conventions/shared/`, such as
`typescript/`, add to them and do not repeat them. A language's tools
enforce some of the rules, as its files say. The rest are review checks.

A unit is any code with its own interface, such as a module, a class or a
function. The rules are defaults for code that is maintained. A project's
own conventions, in `docs/conventions/` beside `shared/`, may set a
different rule for a clear reason, and state the reason there.

A change that touches a unit also brings that unit's existing code in line
with these rules, unless the code departs from them for a clear reason.

## Design

- Judge a design by the quality of the result, not by how little code it
  takes. More types or files are no reason to choose a weaker design.
- A unit does one job. An option or parameter does not add a second job to
  it. When a caller needs two steps, such as parsing and then checking a
  range, it composes two units.
- Pass a unit what it uses, through its parameters. A unit does not reach for
  a global, a singleton, process state such as environment variables or the
  working folder, or an effect such as reading the clock or a random number
  source. The program reads such values, and the person's time zone and
  language, once, near its entry point, and passes them down. A library has
  no entry point of its own, so such values come from its caller. Before
  passing something in, check whether the unit needs it at all. Removing a
  dependency is better than passing it in.
- Pass the narrowest input that covers what a unit uses. When it only reads
  values, pass those values, not the object they come from.
- Keep decisions in pure functions. Code that has effects, such as reading
  files or running programs, gathers the values, calls those functions and
  applies their results.
- Move code that more than one unit repeats into a shared unit where it
  belongs.
- Inherit only to implement an interface. Do not inherit only to share code.
  Add optional behavior as separate objects that a unit composes, not through
  more inheritance or a growing set of flags.
- A variant from a closed set is a property: a boolean for a single on/off
  choice, or a type whose values exclude each other for several choices.
- Make code testable through its design, such as by passing dependencies in.
  Code under test gains no code, parameter, optional input or export that
  exists only for tests.
- Rely only on what a library, a runtime or a tool documents. When no
  documented way exists and the code must rely on other behavior, a comment
  names that behavior and a test covers it.
- Check input that comes from outside the program, such as files, arguments,
  network responses or another program's output, where it enters. Turn it
  into the program's own types there, so the code behind that point works
  with values known to be valid.
- Express a constraint in the type when the language can. A function that
  checks a value returns it with a type that shows it was checked, rather
  than a boolean the caller must act on.
- Report invalid input at once, with a message that names the value, what
  it must be and what it was.

## Data and state

- Prefer immutable values and pure functions. Change a value by building a
  new one. Mutate in place only for a clear reason, such as measured
  performance, and say why in a comment. A mutable local value that leaves its
  function only once it is finished is fine.
- A function does not change its parameters or what they point to.
- Give data with a different role its own type, even when its fields match
  another type's. Values that may be left unset, such as options, settings
  or configuration, are a different type from the complete input that a unit
  takes.
- Define defaults once, near the program's entry point, and pass them down.
  One pure function fills the unset values from the defaults and builds the
  complete input. Inner functions take complete input and do not fill in
  what their caller left out, not even with a default argument. A library's
  public functions are its entry points, so they are where its defaults
  live. A constant that is part of a unit's contract, such as a format's
  fixed value, is fine.
- Stored data, such as a file format, has its own types, so that changing
  the program's types does not change what it reads and writes by accident.
- A program stores, compares and calculates with moments in UTC, or as a
  count since 1970, which is the same everywhere. Only text that a person
  reads is in a local time zone, and the program makes it at the last step.
- Name a magic number or text as a constant: a value whose meaning the
  literal does not show, or that must stay in step with another place. `0`
  and `1` often need no name.

## Names, files and order

- The value a function works on comes first, then what configures it. A
  range is `min, max`, and both bounds are inclusive. A name that echoes a
  platform function, such as `round`, keeps its meaning and only adds to it.
- Name a function so that it reads well where it is called, and never so
  that it misleads. A function that acts or has an effect, such as checking,
  asserting, throwing, writing or running other code, gets a verb, as in
  `checkCommand`. A function that returns a boolean reads as a question, as
  in `isOptionWord` or `hasOptions`. A pure function may take a verb or a
  noun, whichever reads best at the call site, as in `clamp(value, min, max)`
  or `help(command)`. A name established for its kind of function stays, such
  as `invariant`. A function that returns a new value is not named `set…`, and
  one that returns a message is not named as if it answered yes or no.
- Prefer a full, descriptive name. A one-letter name is fine where it is
  clear, such as `x` and `y` for coordinates. A full name matters most where
  others read it without the source, such as a parameter of a library's
  public function.
- A rename renames everything named after the old name in the same change:
  locals, parameters, tests, docs and comments. Inside a repository, a rename
  updates every use and leaves no alias behind.
- What others outside the repository rely on, such as a library's exports,
  a command's options or a file format, is the project's external interface.
  Changing or removing a part of it breaks its users, so it is the owner's
  decision, never a side effect of a tidy-up.
- Order functions top-down by use: the entry point first, then the functions
  it calls.
- Match the style of the file you change. The language's formatter decides
  the layout.

## Control flow

- A condition is a real boolean. Compare explicitly, never by a value's
  truthiness.
- A branch over a closed set handles every member, so that adding a member
  makes the compiler or the linter report each branch that misses it.

## Comments

A comment says what the code cannot: a contract, a reason, a constraint, a
unit of measure or an edge case. Leave out comments that restate the code,
and history. Doc comments on a public interface follow the language's
documentation rules.

## Dependencies

Keep runtime dependencies minimal. Prefer the platform's own APIs when they
are enough. Add a dependency only with a stated reason, and prefer one that
is small and actively maintained. Tools that only the build, the checks or
the tests use are development dependencies.
