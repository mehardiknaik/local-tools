import 'core-js';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import { createBrowserRouter, matchRoutes, RouterProvider, type RouteObject } from 'react-router';
import App from '@/App';
import { routes } from '@/routes';
import { BASENAME } from '@/seo/site';
import { registerServiceWorker } from '@/lib/pwa';
import '@/console';
import '@/index.scss';

/**
 * Load the `lazy` routes of the current URL before the first render, so the
 * client renders the same markup as the prerendered page and hydration matches.
 */
async function resolveLazyMatches(list: RouteObject[]) {
  const matches = matchRoutes(list, window.location, BASENAME) ?? [];
  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy !== 'function') return;
      try {
        Object.assign(route, await route.lazy(), { lazy: undefined });
      } catch {
        // Leave `lazy` in place: the router retries it and shows the route's errorElement.
      }
    })
  );
}

async function start() {
  await resolveLazyMatches(routes);
  const router = createBrowserRouter(routes, { basename: BASENAME });

  const container = document.getElementById('root')!;
  const app = (
    <StrictMode>
      <App>
        <RouterProvider router={router} />
      </App>
    </StrictMode>
  );

  // Prerendered pages already contain markup: hydrate it. Dev server pages are empty.
  if (container.hasChildNodes()) {
    hydrateRoot(container, app);
  } else {
    createRoot(container).render(app);
  }
}

registerServiceWorker();
void start();
