// Copied from mrzli/project-template by its sync. Edit it there.
import { createServer } from 'node:net';

// A port of this machine that no program listens on, which the system picks.
// Another program may take it before the caller uses it, so what listens on it
// must fail when it is taken.
export async function freePort(): Promise<number> {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<number>();
  server.once('error', reject);
  server.listen({ host: '127.0.0.1', port: 0 }, () => {
    const address = server.address();
    server.close(() => {
      if (address === null || typeof address === 'string') {
        reject(new Error('The system gave no port.'));
      } else {
        resolve(address.port);
      }
    });
  });
  return promise;
}

// Whether a program listens on the port of this machine. Any other error of
// the check, such as a value that is no port, is thrown.
export async function isPortTaken(port: number): Promise<boolean> {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<boolean>();
  server.once('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      resolve(true);
    } else {
      reject(error);
    }
  });
  server.listen({ host: '127.0.0.1', port }, () => {
    server.close(() => {
      resolve(false);
    });
  });
  return promise;
}
