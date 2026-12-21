import { extname } from 'node:path';

// The fill marks: text in a starting file that the create-project skill
// replaces with the project's own, such as <!-- fill: the project's purpose
// -->. FILL_MARK_FORMATS lists the file formats that hold marks, each with how
// its marks look. A format that the table lacks is not searched. Pure.

// A mark written as an HTML comment: a comment in a Markdown file, and text
// inside a string in a TOML file, where add writes one for the project's
// description.
const htmlCommentMark = /<!--\s*fill:.*?-->/g;

// File formats and the fill mark that their files hold.
export interface FillMarkFormat {
  // The file name extensions of the formats, with their dot, such as .md.
  readonly extensions: readonly string[];
  // Finds a mark in one line, with the g flag.
  readonly mark: RegExp;
}

export const FILL_MARK_FORMATS: readonly FillMarkFormat[] = [
  { extensions: ['.md', '.toml'], mark: htmlCommentMark },
];

// A fill mark that a file still holds.
export interface FillMark {
  readonly path: string;
  // The line's number, from 1.
  readonly line: number;
  // The mark as written, such as <!-- fill: the project's purpose -->.
  readonly text: string;
}

// The fill marks in the text of the file at path, in order. A file of a format
// that the table lacks has none. A mark sits on one line.
export function findFillMarks(path: string, text: string): FillMark[] {
  const format = formatOf(path);
  if (format === undefined) {
    return [];
  }
  return text.split('\n').flatMap((line, index) =>
    [...line.matchAll(format.mark)].map((found) => ({
      path,
      line: index + 1,
      text: found[0],
    })),
  );
}

function formatOf(path: string): FillMarkFormat | undefined {
  const extension = extname(path).toLowerCase();
  return FILL_MARK_FORMATS.find(({ extensions }) => extensions.includes(extension));
}
