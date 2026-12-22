// Copied from mrzli/project-template by its sync. Edit it there.
import { once } from 'node:events';

import { build, preview } from 'vite';

// The program that serves an app to its page tests: node serve-build.ts <host>
// <port>, in the app's folder. It builds the app with the app's own Vite
// configuration, serves the build, and then prints the line that config.ts waits
// for. It ends with an error when the build fails or the port is taken. build()
// builds only the client part, so an app that Vite also builds a server part for
// gives its own webServer, with the command vite build. Node runs
// this file as it is, by leaving out its types, so it imports no other file of
// this package, which Node would find only with a file extension.

// oxlint-disable-next-line no-restricted-properties -- The program's entry point.
const [host, port] = process.argv.slice(2);
if (host === undefined || port === undefined) {
  throw new Error('Usage: node serve-build.ts <host> <port>');
}

await build();
const server = await preview({ preview: { host, port: Number(port), strictPort: true } });
// Vite does not document that preview() waits until the server listens, while
// Node documents this property and this event.
if (!server.httpServer.listening) {
  await once(server.httpServer, 'listening');
}
// Kept in step with readyLine in config.ts.
console.log(`Serving the build at http://${host}:${port}/`);
