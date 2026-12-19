/**
 * Progressive Web App files, written by scripts/prerender.ts once every page is in dist/:
 *
 * - icons/*.png        rendered from public/icon.svg and public/icon-maskable.svg
 * - manifest.webmanifest (screenshots come from scripts/screenshots.ts)
 * - sw.js              service worker that precaches the whole build for offline use
 *
 * The service worker is generated last, so its precache list and version cover
 * every file of the build. src/lib/pwa.ts registers it in the browser.
 */
import { Resvg } from '@resvg/resvg-js';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { ManifestScreenshot } from './screenshots';

export interface PwaInput {
  dist: string;
  /** Router basename: '' or '/repo'. */
  basePath: string;
  name: string;
  shortName: string;
  description: string;
  lang: string;
  themeColor: string;
  backgroundColor: string;
  /** Home-screen shortcuts (long press on the app icon). */
  shortcuts: { name: string; description?: string; path: string }[];
  /** Install dialog screenshots, from scripts/screenshots.ts. */
  screenshots: ManifestScreenshot[];
}

const ICONS = [
  { source: 'icon.svg', file: 'icons/icon-192.png', size: 192, purpose: 'any' },
  { source: 'icon.svg', file: 'icons/icon-512.png', size: 512, purpose: 'any' },
  { source: 'icon-maskable.svg', file: 'icons/icon-maskable-192.png', size: 192, purpose: 'maskable' },
  { source: 'icon-maskable.svg', file: 'icons/icon-maskable-512.png', size: 512, purpose: 'maskable' },
  // iOS rounds the corners itself, so the full-bleed artwork fits it.
  { source: 'icon-maskable.svg', file: 'icons/apple-touch-icon.png', size: 180, purpose: '' }
] as const;

/** Build output never cached by the service worker. */
const NOT_PRECACHED = [
  /^og\//, // social images: only crawlers fetch them
  /^screenshots\//, // only the install dialog shows them, online
  /^sw\.js$/,
  /\.map$/,
  /\.LICENSE\.txt$/,
  /^rsdoctor-report\.html$/,
  /^\.rsdoctor\//,
  /^sitemap\.xml$/,
  /^robots\.txt$/
];

function writeFile(dist: string, relative: string, content: string | Buffer) {
  const file = path.join(dist, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function listFiles(dir: string, root = dir): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, root);
    return [path.relative(root, full).split(path.sep).join('/')];
  });
}

/**
 * The URL a built file is served at. Pages are requested without .html, as in
 * scripts/prerender.ts: index.html -> /, blog/index.html -> /blog/, blog/post.html -> /blog/post.
 * 404.html keeps its name: the service worker serves it for URLs it has no page for.
 */
function servedPath(file: string, basePath: string): string {
  if (file === '404.html' || !file.endsWith('.html')) return `${basePath}/${file}`;
  if (file === 'index.html') return `${basePath}/`;
  if (file.endsWith('/index.html')) return `${basePath}/${file.slice(0, -'index.html'.length)}`;
  return `${basePath}/${file.slice(0, -'.html'.length)}`;
}

function renderIcons(dist: string) {
  for (const icon of ICONS) {
    const svg = fs.readFileSync(path.join(dist, icon.source), 'utf-8');
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: icon.size } }).render().asPng();
    writeFile(dist, icon.file, png);
  }
}

function buildManifest(o: PwaInput): string {
  const scope = `${o.basePath}/`;
  const icons = [
    ...ICONS.filter((i) => i.purpose).map((i) => ({
      src: `${o.basePath}/${i.file}`,
      sizes: `${i.size}x${i.size}`,
      type: 'image/png',
      purpose: i.purpose
    })),
    { src: `${o.basePath}/icon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
  ];
  const manifest = {
    id: scope,
    name: o.name,
    short_name: o.shortName,
    description: o.description,
    lang: o.lang,
    dir: 'ltr',
    start_url: scope,
    scope,
    display: 'standalone',
    theme_color: o.themeColor,
    background_color: o.backgroundColor,
    categories: ['utilities', 'productivity'],
    icons,
    ...(o.screenshots.length ? { screenshots: o.screenshots } : {}),
    shortcuts: o.shortcuts.map((s) => ({
      name: s.name,
      description: s.description,
      url: `${o.basePath}${s.path}`,
      icons: [{ src: `${o.basePath}/icons/icon-192.png`, sizes: '192x192', type: 'image/png' }]
    }))
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/**
 * Service worker source. Strategy:
 * - Install: download every build file into a cache named after the build. The
 *   new worker then waits, so pages keep the files they started with, until the
 *   page asks it to take over (SKIP_WAITING, sent by src/lib/pwa.ts).
 * - Pages: served from the cache, so the app opens offline. A URL without a
 *   prerendered page tries the network, then falls back to 404.html, which
 *   renders whichever route matches in the browser.
 * - config.js: network first, as it can change without a rebuild.
 * - Other build files: cache first (their names carry a content hash).
 * - Anything else, and other origins: straight to the network.
 */
function buildServiceWorker(version: string, basePath: string, precache: string[]): string {
  return `/* Generated by scripts/pwa.ts. Do not edit. */
'use strict';

var CACHE_PREFIX = 'local-tools-';
var CACHE = CACHE_PREFIX + ${JSON.stringify(version)};
var BASE = ${JSON.stringify(basePath)};
var PRECACHE = ${JSON.stringify(precache, null, 2)};
var FALLBACK = BASE + '/404.html';
var NETWORK_FIRST = [BASE + '/config.js'];

/** Cache a response. A redirected one is copied, since a page answer must not be marked redirected. */
function store(cache, url, response) {
  if (!response.redirected) return cache.put(url, response);
  return response.blob().then(function (body) {
    return cache.put(
      url,
      new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers })
    );
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return fetch(new Request(url, { cache: 'reload' })).then(function (response) {
            if (!response.ok) throw new Error('Precache failed: ' + url + ' (' + response.status + ')');
            return store(cache, url, response);
          });
        })
      );
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/** Cached page for a path: tried as given, with and without a trailing slash, and without .html. */
function cachedPage(cache, pathname) {
  var candidates = [pathname];
  if (/\\/index\\.html$/.test(pathname)) candidates.push(pathname.slice(0, -'index.html'.length));
  else if (/\\.html$/.test(pathname)) candidates.push(pathname.slice(0, -'.html'.length));
  if (/\\/$/.test(pathname)) candidates.push(pathname.slice(0, -1));
  else candidates.push(pathname + '/');

  return candidates.reduce(function (found, candidate) {
    return found.then(function (response) {
      return response || cache.match(candidate);
    });
  }, Promise.resolve(undefined));
}

function page(request) {
  var pathname = new URL(request.url).pathname;
  return caches.open(CACHE).then(function (cache) {
    return cachedPage(cache, pathname).then(function (cached) {
      if (cached) return cached;
      return fetch(request).catch(function () {
        return cache.match(FALLBACK).then(function (fallback) {
          return fallback || Response.error();
        });
      });
    });
  });
}

function networkFirst(request, key) {
  return caches.open(CACHE).then(function (cache) {
    return fetch(request)
      .then(function (response) {
        if (response.ok) cache.put(key, response.clone());
        return response;
      })
      .catch(function () {
        return cache.match(key).then(function (cached) {
          return cached || Response.error();
        });
      });
  });
}

function cacheFirst(request, key) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(key).then(function (cached) {
      return cached || fetch(request);
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(BASE + '/') !== 0) return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request));
  } else if (NETWORK_FIRST.indexOf(url.pathname) !== -1) {
    event.respondWith(networkFirst(request, url.pathname));
  } else if (PRECACHE.indexOf(url.pathname) !== -1) {
    event.respondWith(cacheFirst(request, url.pathname));
  }
});
`;
}

/** Write the icons, the manifest and the service worker. Returns the number of precached files. */
export function writePwaFiles(o: PwaInput): number {
  renderIcons(o.dist);
  writeFile(o.dist, 'manifest.webmanifest', buildManifest(o));

  const files = listFiles(o.dist)
    .filter((file) => !NOT_PRECACHED.some((re) => re.test(file)))
    .sort();

  // The version changes whenever any precached file does, which makes browsers install the new worker.
  const hash = crypto.createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(o.dist, file)));
  }
  const version = hash.digest('hex').slice(0, 12);

  const precache = files.map((file) => servedPath(file, o.basePath));
  writeFile(o.dist, 'sw.js', buildServiceWorker(version, o.basePath, precache));
  return files.length;
}
