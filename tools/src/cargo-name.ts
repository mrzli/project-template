import { RUST_LAYER } from './layers';

// The names that Cargo refuses for a project of the languages/rust layer,
// whose Cargo.toml takes the project's name as its package's name. create and
// add check it before they write. Pure.

// The strict and the reserved keywords of the Rust Reference
// (https://doc.rust-lang.org/reference/keywords.html), up to the 2024 edition,
// without Self and _, which no project name can be, and without gen, which
// Cargo accepts.
const rustKeywords: ReadonlySet<string> = new Set(
  [
    'as async await break const continue crate dyn else enum extern false fn for if impl in let',
    'loop match mod move mut pub ref return self static struct super trait true type unsafe use',
    'where while',
    'abstract become box do final macro override priv try typeof unsized virtual yield',
  ].flatMap((line) => line.split(' ')),
);

// The other names that cargo new refuses, with its reason: its manual says
// only that it has additional restrictions, and its error messages name these.
// A build of a package with one of the first four fails too. Cargo builds a
// package named by a keyword or test; they are refused because cargo new
// refuses them.
const cargoNames: ReadonlyMap<string, string> = new Map([
  ...['build', 'deps', 'examples', 'incremental'].map(
    (name) => [name, "it is one of Cargo's build folders"] as const,
  ),
  ['test', "it is the name of Rust's test library"],
]);

// The problems with a project's name as the name of its Cargo package, as lines
// to show, or none when layers, the project's layers, lack languages/rust.
// They follow the rules of the name field in the Cargo Book
// (https://doc.rust-lang.org/cargo/reference/manifest.html#the-name-field): only
// letters, digits, - and _, and as cargo new requires, an identifier that is no
// keyword. The rules that only crates.io has do not apply, since the layer's
// Cargo.toml does not publish. Of the other characters that pathProblems lets
// through, the dot is the only one that Cargo refuses.
export function cargoNameProblems(layers: readonly string[], name: string): string[] {
  if (!layers.includes(RUST_LAYER)) {
    return [];
  }
  const reserved = rustKeywords.has(name) ? 'it is a Rust keyword' : cargoNames.get(name);
  const reasons = [
    ...(name.includes('.') ? ['it has a dot'] : []),
    ...(/^\d/.test(name) ? ['it starts with a digit'] : []),
    ...(reserved === undefined ? [] : [reserved]),
  ];
  return reasons.map(
    (reason) =>
      `The project's folder name cannot name a Cargo package, which the layer ${RUST_LAYER} needs, because ${reason}: ${name}`,
  );
}
