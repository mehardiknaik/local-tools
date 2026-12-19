/**
 * Node entry used only at build time by scripts/prerender.ts.
 * Renders one route to static HTML and returns its SEO data.
 */
import { StrictMode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import App from '@/App';
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from '@/seo/head';
import { BASENAME, absoluteUrl, site } from '@/seo/site';
import { getPrerenderPaths, NOT_FOUND_PATH, routes } from '@/routes';
import { categories } from '@/data/data';
import '@/index.scss';

/** What the build needs from a page's head: social image, sitemap entry. */
export interface PageSeo {
  /** Page title without site.titleTemplate, drawn on the social image. */
  pageTitle: string;
  description: string;
  /** Canonical URL. */
  url: string;
  noindex: boolean;
  /** Set when the page uses a generated social image (path under dist/). */
  ogImageFile?: string;
}

export interface RenderResult {
  /** Page markup for #root. */
  html: string;
  /** <title>, <meta> and <link> tags from <Helmet>, for <head>. */
  head: string;
  seo: PageSeo;
}

/**
 * React 19 hoists <title>, <meta> and <link> (what <Helmet> renders) out of the
 * component tree. Without an <html> element in the tree it writes them at the
 * start of the output, before the page markup: split them off for <head>.
 */
function splitHead(output: string): { head: string; html: string } {
  const hoisted =
    /^(?:<title\b[^>]*>[\s\S]*?<\/title>|<(?:meta|link)\b[^>]*\/?>)*/i.exec(output)?.[0] ?? '';
  return { head: hoisted, html: output.slice(hoisted.length) };
}

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** Read the build's SEO data back from the head tags <Helmet> rendered. */
function readSeo(head: string, path: string): PageSeo {
  const attr = (tag: string, name: string) =>
    decode(new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? '');
  const meta = (key: string) => {
    const tag = [...head.matchAll(/<meta\b[^>]*>/gi)].find(
      (m) => attr(m[0], 'name') === key || attr(m[0], 'property') === key
    );
    return tag ? attr(tag[0], 'content') : '';
  };
  const canonical = /<link\b[^>]*\brel="canonical"[^>]*>/i.exec(head)?.[0];
  const title = decode(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? site.defaultTitle);

  const [prefix, suffix] = site.titleTemplate.split('%s');
  const pageTitle =
    title !== site.defaultTitle && title.startsWith(prefix) && title.endsWith(suffix)
      ? title.slice(prefix.length, title.length - suffix.length)
      : title;

  const ogBase = absoluteUrl('/og/');
  const image = meta('og:image');

  return {
    pageTitle,
    description: meta('description') || site.description,
    url: canonical ? attr(canonical, 'href') : absoluteUrl(path),
    noindex: meta('robots').includes('noindex'),
    ogImageFile: image.startsWith(ogBase) ? `og/${image.slice(ogBase.length)}` : undefined
  };
}

export async function render(path: string): Promise<RenderResult> {
  // The static handler runs each matched route's `lazy` before rendering.
  const handler = createStaticHandler(routes, { basename: BASENAME });
  const context = await handler.query(new Request(`http://localhost${BASENAME}${path}`));
  if (context instanceof Response) {
    throw new Error(`Route ${path} returned a Response (status ${context.status}); cannot prerender it`);
  }
  const router = createStaticRouter(handler.dataRoutes, context);

  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <App>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </App>
    </StrictMode>
  );

  let output = '';
  for await (const chunk of prelude) output += chunk.toString();

  const { head, html } = splitHead(output);
  return { html, head, seo: readSeo(head, path) };
}

export {
  getPrerenderPaths,
  NOT_FOUND_PATH,
  site,
  absoluteUrl,
  categories,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT
};
