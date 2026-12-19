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
  /** Installed app (manifest.webmanifest, written by scripts/pwa.ts). */
  app: {
    /** Name under the home-screen icon. Keep it to about 12 characters. */
    shortName: 'Local Tools',
    /** Title bar colour; matches the light theme-color meta tag (src/lib/theme.ts). */
    themeColor: '#eaddff',
    /** Splash screen background: the light theme's --bg. */
    backgroundColor: '#fef7ff',
    /**
     * Pages captured at build time for the install dialog, each at desktop (wide)
     * and phone (narrow) size. See scripts/screenshots.ts.
     */
    screenshots: [
      { path: '/', label: 'All tools on the home page' },
      { path: '/calculators/sip', label: 'SIP calculator' },
      { path: '/messaging/whatsapp', label: 'WhatsApp message without saving the number' }
    ]
  },
  /** Default social image, or '' to auto-generate one per page at build time. */
  defaultImage: ''
};

export type Site = typeof site;

/** Absolute URL for a path inside the app (path is relative to the basename). */
export function absoluteUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${site.url}${site.basePath}${clean === '/' ? '/' : clean}`;
}
