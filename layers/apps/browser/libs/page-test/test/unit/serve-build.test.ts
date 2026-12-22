// Copied from mrzli/project-template by its sync. Edit it there.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const PROGRAM = fileURLToPath(new URL('../../src/serve-build.ts', import.meta.url));
const HOST = '127.0.0.1';

// Each test starts a program that builds, while other checks may run beside it.
const TIME_LIMIT = 60_000;

// Listens on a free port, and gives it.
async function listen(server: Server): Promise<number> {
  server.listen(0, HOST);
  await once(server, 'listening');
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server has no port.');
  }
  return address.port;
}

async function close(server: Server): Promise<void> {
  server.close();
  await once(server, 'close');
}

async function freePort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await close(server);
  return port;
}

// The output and the errors of the program until the text comes or it ends, and
// its exit code, null while it runs.
async function outputUntil(program: ChildProcess, text: string) {
  let output = '';
  const seen = new Promise<void>((resolve) => {
    for (const stream of [program.stdout, program.stderr]) {
      stream?.on('data', (chunk: Buffer) => {
        output += chunk.toString();
        if (output.includes(text)) {
          resolve();
        }
      });
    }
  });
  await Promise.race([seen, once(program, 'close')]);
  return { output, exitCode: program.exitCode };
}

describe('serve-build', { timeout: TIME_LIMIT }, () => {
  let folder = '';
  let program: ChildProcess | undefined;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'serve-build-'));
    await writeFile(join(folder, 'index.html'), '<script type="module" src="/main.js"></script>');
    await writeFile(join(folder, 'main.js'), 'console.log("the app");');
    // Its own configuration, which the program must read.
    await writeFile(
      join(folder, 'vite.config.js'),
      'export default { build: { assetsDir: "own" } };',
    );
  });

  afterEach(async () => {
    if (program !== undefined && program.exitCode === null) {
      program.kill();
      await once(program, 'close');
    }
    await rm(folder, { recursive: true });
  });

  function start(port: number): ChildProcess {
    program = spawn('node', [PROGRAM, HOST, String(port)], { cwd: folder });
    return program;
  }

  it("serves a build with the app's configuration once it prints its line", async () => {
    const port = await freePort();
    const line = `Serving the build at http://${HOST}:${port}/`;
    const actual = await outputUntil(start(port), line);
    expect(actual.output).toContain(line);
    const page = await fetch(`http://${HOST}:${port}/`);
    expect(await page.text()).toContain('src="/own/');
  });

  it('fails when another program has the port', async () => {
    const server = createServer();
    const port = await listen(server);
    const actual = await outputUntil(start(port), 'Serving the build');
    await close(server);
    expect(actual.output).toContain(`Port ${port} is already in use`);
    expect(actual.exitCode).toBe(1);
  });

  it('fails when the build fails', async () => {
    await writeFile(join(folder, 'main.js'), "import './missing.js';");
    const actual = await outputUntil(start(await freePort()), 'Serving the build');
    expect(actual.output).toContain('./missing.js');
    expect(actual.exitCode).toBe(1);
  });
});
