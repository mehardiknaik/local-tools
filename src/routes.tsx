import { lazy, type ComponentType } from 'react';
import { generatePath, type RouteObject } from 'react-router';
import AppShell from './components/layout/AppShell';
import withSuspense from './HOC/withSuspense';
import { PageLoading } from './components/TopLoader';
import { allTools, categories } from '@/data/data';

const page = <T extends object>(load: () => Promise<{ default: ComponentType<T> }>) =>
  withSuspense(lazy(load), <PageLoading />);

const Home = page(() => import(/* webpackChunkName: "page-home" */ '@/pages/Home'));
const Category = page(() => import(/* webpackChunkName: "page-category" */ '@/pages/Category'));
const NotFound = page(() => import(/* webpackChunkName: "page-404" */ '@/pages/NotFound'));

/**
 * Page of each tool, by the tool's `id` in src/data/data.ts.
 * Add an entry here when you add a tool there.
 */
const TOOL_PAGES: Record<string, ComponentType> = {
  send: page(() => import(/* webpackChunkName: "tool-send" */ '@/pages/share/Send')),
  chat: page(() => import(/* webpackChunkName: "tool-chat" */ '@/pages/share/Chat')),
  call: page(() => import(/* webpackChunkName: "tool-call" */ '@/pages/share/Call'))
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
    children: [
      { path: '/', element: <Home /> },
      ...categories.flatMap((category): RouteObject[] => [
        { path: category.href, element: <Category id={category.id} /> },
        ...category.tools.map((tool) => {
          const ToolPage = TOOL_PAGES[tool.id];
          return { path: tool.href, element: <ToolPage /> };
        })
      ]),
      { path: '*', element: <NotFound /> }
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
