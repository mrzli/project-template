// Copied from mrzli/project-template by its sync. Edit it there.
import { type Expression, parseSync, Visitor } from 'oxc-parser';

// The imports of a TypeScript file, read from its text alone, with oxc-parser.

export interface FoundImport {
  // The path or package that is imported.
  readonly specifier: string;
  // The line of the specifier, from 1.
  readonly line: number;
}

export const FILE_IMPORTS_KINDS = ['imports', 'problem'] as const;
export type FileImportsKind = (typeof FILE_IMPORTS_KINDS)[number];

export interface FileImportsBase {
  readonly kind: FileImportsKind;
}

export interface FileImportsFound extends FileImportsBase {
  readonly kind: 'imports';
  readonly imports: readonly FoundImport[];
}

export interface FileImportsProblem extends FileImportsBase {
  readonly kind: 'problem';
  readonly line: number;
  readonly message: string;
}

// The imports of a file, or why it could not be parsed.
export type FileImports = FileImportsFound | FileImportsProblem;

// The imports in text, the content of the file at path, whose extension says how
// to parse it: import and import type, export … from, and import('…') with a
// literal, also in a type.
export function findImports(path: string, text: string): FileImports {
  const { program, errors } = parseSync(path, text);
  const [error] = errors;
  if (error !== undefined) {
    return {
      kind: 'problem',
      line: lineAt(text, error.labels[0]?.start ?? 0),
      message: error.message,
    };
  }
  const imports: FoundImport[] = [];
  function add(specifier: string, offset: number): void {
    imports.push({ specifier, line: lineAt(text, offset) });
  }
  new Visitor({
    ImportDeclaration: ({ source }): void => {
      add(source.value, source.start);
    },
    ExportNamedDeclaration: ({ source }): void => {
      if (source !== null) {
        add(source.value, source.start);
      }
    },
    ExportAllDeclaration: ({ source }): void => {
      add(source.value, source.start);
    },
    ImportExpression: ({ source }): void => {
      const specifier = literalText(source);
      if (specifier !== undefined) {
        add(specifier, source.start);
      }
    },
    TSImportType: ({ source }): void => {
      add(source.value, source.start);
    },
  }).visit(program);
  return { kind: 'imports', imports };
}

// The text of a string literal, or of a template literal with no expression.
function literalText(expression: Expression): string | undefined {
  if (expression.type === 'Literal') {
    return typeof expression.value === 'string' ? expression.value : undefined;
  }
  if (expression.type === 'TemplateLiteral' && expression.expressions.length === 0) {
    return expression.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
}

// The line, from 1, of the character at offset.
function lineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}
