import type { ComponentType } from 'react';
import { generatePath, type RouteObject } from 'react-router';
import AppShell from './components/layout/AppShell';
import RouteError from './components/RouteError';
import { done, start } from './components/TopLoader';
import { allTools, categories } from '@/data/data';

type PageModule<P> = Promise<{ default: ComponentType<P> }>;

/** Load a page module, showing the top loader while its chunk downloads. */
async function loadPage<P>(load: () => PageModule<P>): Promise<ComponentType<P>> {
  start();
  try {
    return (await load()).default;
  } finally {
    done();
  }
}

/** Route `lazy` for a page without props. */
const page =
  (load: () => PageModule<object>): RouteObject['lazy'] =>
  async () => ({ Component: await loadPage(load) });

const loadCategory = () => import(/* webpackChunkName: "page-category" */ '@/pages/Category');

/**
 * Page of each tool, by the tool's `id` in src/data/data.ts.
 * Add an entry here when you add a tool there.
 */
const TOOL_PAGES: Record<string, RouteObject['lazy']> = {
  send: page(() => import(/* webpackChunkName: "tool-send" */ '@/pages/share/Send')),
  chat: page(() => import(/* webpackChunkName: "tool-chat" */ '@/pages/share/Chat')),
  call: page(() => import(/* webpackChunkName: "tool-call" */ '@/pages/share/Call')),
  sip: page(() => import(/* webpackChunkName: "tool-sip" */ '@/pages/calculators/Sip')),
  'step-up-sip': page(
    () => import(/* webpackChunkName: "tool-step-up-sip" */ '@/pages/calculators/StepUpSip')
  ),
  lumpsum: page(() => import(/* webpackChunkName: "tool-lumpsum" */ '@/pages/calculators/Lumpsum')),
  'goal-planner': page(
    () => import(/* webpackChunkName: "tool-goal-planner" */ '@/pages/calculators/GoalPlanner')
  ),
  fd: page(() => import(/* webpackChunkName: "tool-fd" */ '@/pages/calculators/Fd')),
  'compound-interest': page(
    () =>
      import(
        /* webpackChunkName: "tool-compound-interest" */ '@/pages/calculators/CompoundInterest'
      )
  ),
  emi: page(() => import(/* webpackChunkName: "tool-emi" */ '@/pages/calculators/Emi')),
  whatsapp: page(() => import(/* webpackChunkName: "tool-whatsapp" */ '@/pages/messaging/WhatsApp'))
};

for (const tool of allTools) {
  if (!TOOL_PAGES[tool.id])
    throw new Error(`No page registered in TOOL_PAGES for tool "${tool.id}"`);
}

type Params = Record<string, string>;

/**
 * Optional `handle` of a route.
 * `prerender` lists the URLs of a dynamic route (e.g. /blog/:slug) to prerender:
 * params objects (`{ slug: 'hello' }`) or full paths (`'/blog/hello'`). It may be async.
 *
 * @example
 * { path: '/blog/:slug', element: <Post />, handle: { prerender: () => [{ slug: 'hello' }] } }
 */
export interface RouteHandle {
  prerender?: () => Array<Params | string> | Promise<Array<Params | string>>;
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    // Shell itself failed: show the error without the sidebar.
    errorElement: <RouteError />,
    children: [
      {
        // Pathless: a page that fails to load shows the error inside the shell.
        errorElement: <RouteError />,
        children: [
          {
            index: true,
            lazy: page(() => import(/* webpackChunkName: "page-home" */ '@/pages/Home'))
          },
          // No element: a route without one renders its children in place.
          ...categories.map(
            (category): RouteObject => ({
              path: category.id,
              children: [
                {
                  index: true,
                  lazy: async () => {
                    const Category = await loadPage(loadCategory);
                    return { element: <Category id={category.id} /> };
                  }
                },
                ...category.tools.map(
                  (tool): RouteObject => ({ path: tool.slug, lazy: TOOL_PAGES[tool.id] })
                )
              ]
            })
          ),
          {
            path: '*',
            lazy: page(() => import(/* webpackChunkName: "page-404" */ '@/pages/NotFound'))
          }
        ]
      }
    ]
  }
];

/** More paths to prerender, e.g. ones not tied to a single route. */
export const extraPrerenderPaths: string[] = [];

/** Path rendered to 404.html. Must match the catch-all route. */
export const NOT_FOUND_PATH = '/404';

export interface PrerenderPaths {
  paths: string[];
  /** Dynamic route patterns that list no paths to prerender. */
  skipped: string[];
}

async function collectPaths(
  list: RouteObject[],
  parent: string,
  out: PrerenderPaths
): Promise<void> {
  for (const route of list) {
    const joined = route.path?.startsWith('/')
      ? route.path
      : `${parent.replace(/\/$/, '')}/${route.path ?? ''}`;
    const pattern = joined.replace(/\/+$/, '') || '/';
    const isOwnPath = route.path !== undefined || route.index;

    if (isOwnPath && !pattern.includes('*')) {
      if (!pattern.includes(':')) {
        out.paths.push(pattern);
      } else {
        const prerender = (route.handle as RouteHandle | undefined)?.prerender;
        if (prerender) {
          for (const entry of await prerender()) {
            out.paths.push(typeof entry === 'string' ? entry : generatePath(pattern, entry));
          }
        } else {
          out.skipped.push(pattern);
        }
      }
    }
    if (route.children) await collectPaths(route.children, pattern, out);
  }
}

/** Every URL to prerender: static routes, dynamic routes' handle.prerender, extraPrerenderPaths. */
export async function getPrerenderPaths(): Promise<PrerenderPaths> {
  const out: PrerenderPaths = { paths: [], skipped: [] };
  await collectPaths(routes, '', out);
  out.paths = [...new Set([...out.paths, ...extraPrerenderPaths])];
  return out;
}
