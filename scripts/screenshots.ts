/**
 * Manifest screenshots (the richer install dialog in Chrome and Edge), taken at
 * build time from the prerendered pages in dist/ with a headless browser.
 *
 * Uses the Chrome installed on the machine (puppeteer-core does not download one):
 * set CHROME_PATH to use another Chromium browser such as Edge. Without a browser
 * the build goes on and the manifest has no screenshots.
 */
import fs from 'fs';
import http from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import puppeteer, { type Browser } from 'puppeteer-core';

export interface ScreenshotPage {
  /** Route inside the app, e.g. '/' or '/calculators/sip'. */
  path: string;
  /** What the screenshot shows; read by assistive technology in the install dialog. */
  label: string;
}

export interface ManifestScreenshot {
  src: string;
  sizes: string;
  type: 'image/png';
  form_factor: 'wide' | 'narrow';
  label: string;
}

/** CSS viewport and pixel ratio of each form factor. Image sizes are their product. */
const FORM_FACTORS = [
  { formFactor: 'wide', width: 1280, height: 800, scale: 1 },
  { formFactor: 'narrow', width: 412, height: 892, scale: 2 }
] as const;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
};

/**
 * Serve dist/ under basePath the way GitHub Pages does: /x -> x.html,
 * /x/ -> x/index.html, anything else -> 404.html.
 */
function serve(dist: string, basePath: string): Promise<http.Server> {
  const resolve = (pathname: string): string | undefined => {
    if (!pathname.startsWith(`${basePath}/`)) return undefined;
    const rel = decodeURIComponent(pathname.slice(basePath.length + 1));
    const candidates = rel === '' || rel.endsWith('/') ? [`${rel}index.html`] : [rel, `${rel}.html`];
    return candidates
      .map((c) => path.join(dist, ...c.split('/')))
      .find((file) => file.startsWith(dist) && fs.existsSync(file) && fs.statSync(file).isFile());
  };

  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    const file = resolve(pathname);
    const target = file ?? path.join(dist, '404.html');
    res.writeHead(file ? 200 : 404, {
      'Content-Type': TYPES[path.extname(target)] ?? 'application/octet-stream'
    });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function launch(): Promise<Browser | undefined> {
  const options = { headless: true, args: ['--hide-scrollbars', '--font-render-hinting=none'] };
  try {
    if (process.env.CHROME_PATH) {
      return await puppeteer.launch({ ...options, executablePath: process.env.CHROME_PATH });
    }
    return await puppeteer.launch({ ...options, channel: 'chrome' });
  } catch (err) {
    console.warn(
      `  ! no screenshots: Chrome not found (${(err as Error).message.split('\n')[0]}). Set CHROME_PATH to a Chromium browser.`
    );
    return undefined;
  }
}

const slug = (route: string) =>
  route.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase() || 'home';

/** Capture every page in both form factors into dist/screenshots/. Returns the manifest entries. */
export async function captureScreenshots(
  dist: string,
  basePath: string,
  pages: ScreenshotPage[]
): Promise<ManifestScreenshot[]> {
  if (!pages.length) return [];
  const browser = await launch();
  if (!browser) return [];
  const server = await serve(dist, basePath);
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const shots: ManifestScreenshot[] = [];

  try {
    const page = await browser.newPage();
    // No service worker: its "works offline" toast would end up in the picture.
    await page.evaluateOnNewDocument(() => {
      delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker;
    });
    await page.emulateMediaFeatures([
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' }
    ]);
    fs.mkdirSync(path.join(dist, 'screenshots'), { recursive: true });

    for (const { formFactor, width, height, scale } of FORM_FACTORS) {
      await page.setViewport({
        width,
        height,
        deviceScaleFactor: scale,
        isMobile: formFactor === 'narrow',
        hasTouch: formFactor === 'narrow'
      });
      for (const { path: route, label } of pages) {
        await page.goto(`${origin}${basePath}${route}`, { waitUntil: 'networkidle0' });
        await page.evaluate(() => document.fonts.ready);
        const file = `screenshots/${formFactor}-${slug(route)}.png`;
        await page.screenshot({ path: path.join(dist, file) as `${string}.png` });
        shots.push({
          src: `${basePath}/${file}`,
          sizes: `${width * scale}x${height * scale}`,
          type: 'image/png',
          form_factor: formFactor,
          label
        });
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  return shots;
}
