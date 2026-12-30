import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { ROUTES } from '../app';

// Makes what the app uses of the browser, and shows the app.
export function run(): void {
  const root = document.querySelector('#root');
  if (root === null) {
    throw new Error('index.html has no element with the id root');
  }
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={createBrowserRouter(ROUTES)} />
    </StrictMode>,
  );
}
