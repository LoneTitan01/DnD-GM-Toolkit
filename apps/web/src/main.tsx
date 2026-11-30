import { AppShell } from '@gmtk/ui';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

// Hash routes on both targets (contracts/ui.md). Only the campaigns route exists so far; T031 builds the rest.
const router = createHashRouter([{ path: '/', element: <AppShell title="GM Toolkit" /> }]);

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element');
}
createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
