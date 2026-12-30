import type { ReactNode } from 'react';
import { Link } from 'react-router';

// The page for an address that no other page has.
export function UnknownPage(): ReactNode {
  return (
    <main className="flex flex-col items-start gap-4 p-4">
      <h1 className="text-xl">No page at this address</h1>
      <Link to="/" className="underline">
        Go to the start page
      </Link>
    </main>
  );
}
