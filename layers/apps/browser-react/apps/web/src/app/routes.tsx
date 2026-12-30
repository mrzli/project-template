import type { RouteObject } from 'react-router';

import { StartPage } from './start-page';
import { UnknownPage } from './unknown-page';

// The pages by their paths.
export const ROUTES: RouteObject[] = [
  { path: '/', element: <StartPage /> },
  { path: '*', element: <UnknownPage /> },
];
