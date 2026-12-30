import { Button } from '@mrzli-jslib/controls';
import { type ReactNode, useState } from 'react';

export function StartPage(): ReactNode {
  const [count, setCount] = useState(0);
  return (
    <main className="flex flex-col items-start gap-4 p-4">
      <h1 className="text-xl">Start page</h1>
      <Button
        onClick={() => {
          setCount((previous) => previous + 1);
        }}
      >
        Clicked: {count}
      </Button>
    </main>
  );
}
