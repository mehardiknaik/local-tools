/**
 * Static site generation. Runs after `webpack --config webpack.config.prod.ts`.
 *
 * For every static route it renders the app to HTML with the Node bundle in .ssr/,
 * injects the page's SEO tags, writes dist/<route>.html, generates the page's
 * social image, then writes sitemap.xml, robots.txt and the PWA files (scripts/pwa.ts).
 */
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import type * as ServerEntry from '../src/entry-server';
import { renderOgImage } from './ogImage';
import { writePwaFiles } from './pwa';
import { captureScreenshots } from './screenshots';

const DIST = path.resolve(process.cwd(), 'dist');
const SERVER_ENTRY = path.resolve(process.cwd(), '.ssr/entry-server.js');
/** Untouched copy of dist/index.html, since prerendering overwrites that file. */
const TEMPLATE_COPY = path.resolve(process.cwd(), '.ssr/template.html');
const EMPTY_ROOT = '<div id="root"></div>';

/**
 * The HtmlWebpackPlugin output is the page template. Keep a copy on the first
 * run so `npm run prerender` can run again on the same build.
 * `npm run build` empties .ssr/, so each new build saves a new copy.
 */
function loadTemplate(): string {
  const built = fs.readFileSync(path.join(DIST, 'index.html'), 'utf-8');
  if (built.includes(EMPTY_ROOT)) {
    fs.writeFileSync(TEMPLATE_COPY, built);
    return built;
  }
  if (fs.existsSync(TEMPLATE_COPY)) return fs.readFileSync(TEMPLATE_COPY, 'utf-8');
  throw new Error(
    `dist/index.html is already prerendered and ${path.relative(process.cwd(), TEMPLATE_COPY)} is missing. Run \`npm run build\`.`
  );
}

/** A built CSS file, without its source-map comment (its relative URL breaks once inlined). */
function readCss(file: string): string {
  return fs
    .readFileSync(file, 'utf-8')
    .replace(/\/\*# sourceMappingURL=[^*]*\*\//g, '')
    .trim();
}

/**
 * Inline CSS as a <style> tag. data-href tells the mini-css-extract runtime the file
 * is already on the page, so loading its chunk on the client does not fetch it again.
 */
function styleTag(href: string, css: string): string {
  return `<style data-href="${href}">${css.replace(/<\/style/gi, '<\\/style')}</style>`;
}

/** Replace the template's stylesheet links (app.css) with inline <style> tags. */
function inlineTemplateCss(template: string, basePath: string): string {
  return template.replace(/<link\b[^>]*\brel=["']?stylesheet\b[^>]*>/gi, (tag) => {
    const href = /\bhref="([^"]+\.css)"/.exec(tag)?.[1];
    if (!href?.startsWith(`${basePath}/`)) return tag;
    const file = path.join(DIST, ...href.slice(basePath.length + 1).split('/'));
    return fs.existsSync(file) ? styleTag(href, readCss(file)) : tag;
  });
}

interface CssChunk {
  href: string;
  css: string;
  classes: Set<string>;
}

/**
 * CSS is split per chunk, and lazy pages' CSS normally loads only with their JS.
 * Index every built CSS file not already linked by the template, with the class
 * names it styles, so each page can inline just the files its HTML uses.
 */
function indexCssChunks(template: string, basePath: string): CssChunk[] {
  const linked = new Set([...template.matchAll(/<link\b[^>]*\bhref="([^"]+\.css)"/g)].map((m) => m[1]));
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.css')) files.push(full);
    }
  };
  walk(DIST);

  return files
    .map((file) => {
      const href = `${basePath}/${path.relative(DIST, file).split(path.sep).join('/')}`;
      const css = readCss(file);
      // Drop url(...) and strings so file names like font.woff2 are not read as classes.
      const selectors = css
        .replace(/url\([^)]*\)/g, '')
        .replace(/(["'])(?:\\.|(?!\1).)*\1/g, '');
      const classes = new Set([...selectors.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
      return { href, css, classes };
    })
    .filter((chunk) => !linked.has(chunk.href) && chunk.classes.size > 0);
}

/**
 * Inline <style> tags for the CSS chunks whose classes appear in the page markup. */
function pageStylesheets(html: string, chunks: CssChunk[]): string {
  const used = new Set(
    [...html.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean))
  );
  return chunks
    .filter((chunk) => [...chunk.classes].some((name) => used.has(name)))
    .map((chunk) => styleTag(chunk.href, chunk.css))
    .join('');
}

/**
 * '/' -> index.html, '/about' -> about.html, '/blog/post' -> blog/post.html.
 * A route with sub-pages ('/blog' when '/blog/post' exists) -> blog/index.html only:
 * the blog/ folder exists anyway, and hosts such as GitHub Pages redirect /blog to
 * /blog/ and serve its index.html, so a blog.html beside it would never be served.
 */
function outputFile(routePath: string, allPaths: string[]): string {
  if (routePath === '/') return 'index.html';
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  if (allPaths.some((p) => p.startsWith(`/${clean}/`))) return `${clean}/index.html`;
  return `${clean}.html`;
}

/**
 * Insert page CSS right after the template's last stylesheet (app.css),
 * keeping cascade order and letting the browser fetch them before anything else.
 * Falls back to the start of <head> when the template has no CSS.
 */
function insertStylesheets(template: string, links: string): string {
  if (!links) return template;
  const stylesheets = [
    ...template.matchAll(/<link\b[^>]*\brel=["']?stylesheet\b[^>]*>|<style\b[^>]*>[\s\S]*?<\/style>/gi),
  ];
  const last = stylesheets.at(-1);
  if (last?.index !== undefined) {
    const at = last.index + last[0].length;
    return template.slice(0, at) + links + template.slice(at);
  }
  return template.replace(/<head\b[^>]*>/i, (tag) => tag + links);
}

function injectPage(template: string, head: string, html: string, css = ''): string {
  const withHead = insertStylesheets(template, css)
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace('</head>', `${head}</head>`);
  if (!withHead.includes(EMPTY_ROOT)) {
    throw new Error(`Page template has no empty ${EMPTY_ROOT}`);
  }
  if (!html) return withHead;
  return withHead.replace(EMPTY_ROOT, () => `<div id="root">${html}</div>`);
}

function writeFile(relative: string, content: string | Buffer) {
  const file = path.join(DIST, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

async function main() {
  // The server bundle requires react / react-dom from node_modules, which pick their
  // build from NODE_ENV. Without this they use the development build, which writes
  // error messages and component stacks (with local file paths) into the HTML,
  // e.g. for components that switch to client rendering via use(browser()).
  process.env.NODE_ENV = 'production';
  const mod = await import(pathToFileURL(SERVER_ENTRY).href);
  const server: typeof ServerEntry = mod.default ?? mod;
  const { site, absoluteUrl, categories, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT } = server;

  const linkedTemplate = loadTemplate();
  // Index chunks before inlining: the template's own links mark CSS that is not a page chunk.
  const cssChunks = indexCssChunks(linkedTemplate, site.basePath);
  const template = inlineTemplateCss(linkedTemplate, site.basePath);
  const buildDate = new Date().toISOString();
  const sitemap: string[] = [];
  const images = new Set<string>();

  const { paths, skipped } = await server.getPrerenderPaths();
  for (const pattern of skipped) {
    console.warn(
      `  skipped ${pattern}: dynamic route without handle.prerender (served by 404.html, rendered in the browser)`
    );
  }
  const pages = paths.map((p) => ({ path: p, file: outputFile(p, paths) }));
  pages.push({ path: server.NOT_FOUND_PATH, file: '404.html' });

  for (const page of pages) {
    const { html, head, seo } = await server.render(page.path);
    // 404.html is also the fallback for dynamic URLs that were not prerendered,
    // so it ships an empty root: the browser renders whichever route matches.
    // Link this page's own CSS chunks, so it is styled before its JS chunk loads.
    // The webpack runtime sees these <link>s and does not load them again.
    const pageCss = pageStylesheets(html, cssChunks);
    const pageHtml = injectPage(template, head, html, pageCss);
    writeFile(page.file, pageHtml);

    if (seo.ogImageFile && !images.has(seo.ogImageFile)) {
      images.add(seo.ogImageFile);
      writeFile(
        seo.ogImageFile,
        renderOgImage({
          title: seo.pageTitle,
          description: seo.description,
          siteName: site.name,
          url: absoluteUrl('/'),
          themeColor: site.themeColor,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT
        })
      );
    }

    if (!seo.noindex && page.file !== '404.html') {
      sitemap.push(
        `  <url>\n    <loc>${seo.url}</loc>\n    <lastmod>${buildDate}</lastmod>\n  </url>`
      );
    }
    console.log(`  prerendered ${page.path.padEnd(24)} -> dist/${page.file}`);
  }

  writeFile(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.join('\n')}\n</urlset>\n`
  );

  // A robots.txt in public/ takes precedence.
  if (!fs.existsSync(path.join(DIST, 'robots.txt'))) {
    writeFile('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`);
  }

  const screenshots = await captureScreenshots(DIST, site.basePath, site.app.screenshots);

  // Last: the service worker precaches every file written before it.
  const precached = writePwaFiles({
    dist: DIST,
    basePath: site.basePath,
    name: site.name,
    shortName: site.app.shortName,
    description: site.description,
    lang: site.locale.replace('_', '-'),
    themeColor: site.app.themeColor,
    backgroundColor: site.app.backgroundColor,
    shortcuts: categories.map((c) => ({ name: c.title, description: c.pageDesc, path: `/${c.id}/` })),
    screenshots
  });

  console.log(
    `\n✓ ${pages.length} pages, ${images.size} social images, sitemap.xml, robots.txt in dist/`
  );
  console.log(
    `✓ manifest.webmanifest, icons, ${screenshots.length} screenshots, sw.js (${precached} files precached)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
