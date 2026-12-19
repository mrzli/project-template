// Writing commands for a POSIX shell, such as the ones a hint tells the user
// to run.

// Characters a word may hold and stay one word, as written, in a POSIX shell.
const PLAIN_WORD = /^[A-Za-z0-9_./:@%+,=-]+$/;

// The word as a POSIX shell reads it back unchanged: as written when it holds
// only plain characters, otherwise in single quotes, with each ' written as
// '\''.
export function shellWord(word: string): string {
  return PLAIN_WORD.test(word) ? word : `'${word.replaceAll("'", String.raw`'\''`)}'`;
}
