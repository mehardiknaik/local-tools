/**
 * Site-wide SEO settings. Edit these for your project.
 *
 * SITE_URL  - absolute origin of the deployed site, e.g. https://example.com
 * PUBLIC_URL - path the app is served from, e.g. / or /my-repo/
 */
const PUBLIC_URL = process.env.PUBLIC_URL || '/';

/** Router basename: PUBLIC_URL without the trailing slash ('' for root). */
export const BASENAME = PUBLIC_URL.replace(/\/+$/, '');

export const site = {
  name: 'Local Tools',
  /** Used when a page sets no title. */
  defaultTitle: 'Local Tools - Private Browser Tools, No Uploads',
  /** %s is replaced with the page title. */
  titleTemplate: '%s | Local Tools',
  description:
    'Free browser tools that keep your data on your devices: send files between devices, private video calls and more.',
  keywords: ['local tools', 'browser tools', 'no upload', 'privacy'],
  /** Origin without trailing slash. */
  url: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  basePath: BASENAME,
  locale: 'en_US',
  /** Twitter / X handle including @, or '' to omit. */
  twitter: '',
  themeColor: '#6750A4',
  /** Default social image, or '' to auto-generate one per page at build time. */
  defaultImage: ''
};

export type Site = typeof site;

/** Absolute URL for a path inside the app (path is relative to the basename). */
export function absoluteUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${site.url}${site.basePath}${clean === '/' ? '/' : clean}`;
}
