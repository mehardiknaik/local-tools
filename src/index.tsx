import 'core-js';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import { BrowserRouter } from 'react-router';
import App from '@/App';
import { BASENAME } from '@/seo/site';
import '@/console';
import '@/index.scss';

const container = document.getElementById('root')!;
const app = (
  <StrictMode>
    <BrowserRouter basename={BASENAME}>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Prerendered pages already contain markup: hydrate it. Dev server pages are empty.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
