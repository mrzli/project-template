import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { runCaptured } from '../src/bootstrap';

// The lint rules for React of the apps/browser-react layer, run by Oxlint with a
// configuration that extends them as a project's does: what they report, and
// what they must let through.

const layers = new URL('../../layers/', import.meta.url).pathname;
const oxlint = new URL('../node_modules/.bin/oxlint', import.meta.url).pathname;

const RULE_FILES = [
  'languages/typescript/.oxlintrc.base.json',
  'apps/browser-react/.oxlintrc.react.base.json',
] as const;

let folder = '';

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'react-lint-'));
  const names = RULE_FILES.map((file) => file.slice(file.lastIndexOf('/') + 1));
  for (const [index, name] of names.entries()) {
    await cp(join(layers, RULE_FILES[index] ?? ''), join(folder, name));
  }
  await writeFile(
    join(folder, '.oxlintrc.json'),
    JSON.stringify({
      extends: names.map((name) => `./${name}`),
      plugins: [],
      categories: { correctness: 'error', suspicious: 'warn' },
    }),
  );
});

afterAll(async () => {
  if (folder !== '') {
    await rm(folder, { recursive: true, force: true });
  }
});

// The rules of the react plugin that Oxlint reports for a file with the text at
// path, sorted, each once.
async function reactRulesReported(path: string, text: string): Promise<readonly string[]> {
  await mkdir(dirname(join(folder, path)), { recursive: true });
  await writeFile(join(folder, path), text);
  const end = await runCaptured(
    { name: 'oxlint', cwd: folder, argv: [oxlint, '--format', 'unix', path] },
    // The oxlint program finds Node through PATH.
    { PATH: Bun.env['PATH'] },
  );
  if (end.kind !== 'ended') {
    throw new Error(end.problem);
  }
  const rules = [...end.output.matchAll(/\/react[\w-]*\(([\w-]+)\)\]/g)].map(([, rule]) => rule);
  return [...new Set(rules.filter((rule) => rule !== undefined))].toSorted();
}

describe('react-lint', () => {
  interface Example {
    readonly description: string;
    readonly path: string;
    readonly input: string;
    readonly expected: readonly string[];
  }
  const EXAMPLES: readonly Example[] = [
    {
      description: 'reports a hook that runs only sometimes',
      path: 'apps/web/src/conditional.tsx',
      input: `import { type ReactNode, useState } from 'react';
export function Page({ isOn }: { readonly isOn: boolean }): ReactNode {
  if (isOn) {
    useState(0);
  }
  return <p>Text</p>;
}
`,
      expected: ['hooks', 'rules-of-hooks'],
    },
    {
      description: 'reports a value that an effect reads and does not list',
      path: 'apps/web/src/missing.tsx',
      input: `import { type ReactNode, useEffect } from 'react';
export function Page({ id }: { readonly id: string }): ReactNode {
  useEffect(() => {
    globalThis.console.log(id);
  }, []);
  return <p>{id}</p>;
}
`,
      expected: ['exhaustive-deps'],
    },
    {
      description: 'reports a component made while another one renders',
      path: 'apps/web/src/nested.tsx',
      input: `import type { ReactNode } from 'react';
export function Page({ text }: { readonly text: string }): ReactNode {
  function Inner(): ReactNode {
    return <b>{text}</b>;
  }
  return <Inner />;
}
`,
      expected: ['no-unstable-nested-components', 'static-components'],
    },
    {
      description: 'lets an effect list a value only to run again',
      path: 'apps/web/src/trigger.tsx',
      input: `import { type ReactNode, useEffect } from 'react';
import { load } from './load';
export function Page({ retry }: { readonly retry: number }): ReactNode {
  useEffect(() => {
    load();
  }, [retry]);
  return <p>Text</p>;
}
`,
      expected: [],
    },
    {
      description: 'lets a function be passed as a prop',
      path: 'apps/web/src/function-prop.tsx',
      input: `import type { ReactNode } from 'react';
import { List } from './list';
export function Page({ items }: { readonly items: readonly string[] }): ReactNode {
  return <List items={items} renderItem={(item) => <li key={item}>{item}</li>} />;
}
`,
      expected: [],
    },
    {
      description: "lets a page test call the use() of Playwright's fixtures",
      path: 'apps/web/test/page/fixture.test.ts',
      input: `import { test as base } from '@project-template/testing-page-test';
export const test = base.extend<{ readonly name: string }>({
  name: async ({ page }, use) => {
    await page.goto('/');
    await use('x');
  },
});
`,
      expected: [],
    },
  ];
  for (const { description, path, input, expected } of EXAMPLES) {
    it(description, async () => {
      const actual = await reactRulesReported(path, input);
      expect(actual).toEqual([...expected]);
    });
  }
});
