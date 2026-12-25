# CLAUDE.md

Local Tools: a static site of browser-only tools (file send, chat, video call, finance calculators, WhatsApp link). React 19, TypeScript, React Router 8, Webpack 5, SCSS modules. Every page is prerendered to HTML at build time, then hydrated. Deployed to GitHub Pages.

## Commands

- `npm start`: dev server on port 3000 with HMR. Pages are client-rendered only (no prerender).
- `npm run build`: webpack prod build (client to `dist/`, Node SSR bundle to `.ssr/`), then `npm run prerender`.
- `npm run prerender`: rerun static generation on an existing build (`scripts/prerender.ts`).
- `npm run preview`: serve `dist/`.
- `npm run lint` / `npm run lint:fix`.
- No test suite. Verify changes with `npm run lint` and `npm run build`, and check the files in `dist/`.
- Scripts use `NODE_OPTIONS='--import=tsx'`: run them from a POSIX shell (Git Bash), not PowerShell.
- Do not run `npm run clean`: it resets `src/` to a minimal template and deletes components.

## Architecture

- `src/data/data.ts`: the single source of categories and tools. Routes, sidebar, home page and category pages come from it.
- `src/routes.tsx`: builds routes from `data.ts`. Tool pages are lazy-loaded through `TOOL_PAGES`, keyed by tool `id`. A tool without a `TOOL_PAGES` entry throws at startup.
- URL scheme: `/<category.id>` for a category, `/<category.id>/<tool.slug>` for a tool.
- `src/index.tsx`: client entry. It resolves lazy routes for the current URL before the first render, so hydration matches the prerendered markup.
- `src/entry-server.tsx`: build-time render of one route, plus SEO data read back from the head tags.
- `scripts/prerender.ts`: writes one HTML file per route, inlines the CSS each page uses, generates OG images (`scripts/ogImage.ts`), and writes `sitemap.xml` and `robots.txt`. A route with sub-pages becomes `<route>/index.html`; a leaf route becomes `<route>.html`. `404.html` doubles as the SPA fallback.
- PWA: `scripts/pwa.ts` runs last in prerender and writes `manifest.webmanifest`, `icons/*.png` (from `public/icon.svg`, `public/icon-maskable.svg`), manifest screenshots (`scripts/screenshots.ts`: pages from `site.app.screenshots` captured from `dist/` with the installed Chrome via `puppeteer-core`, or `CHROME_PATH`; skipped with a warning when no browser is found) and `sw.js`, which precaches every build file except `og/`, maps and SEO files. `src/lib/pwa.ts` registers it (production only; dev unregisters old workers) and drives the install button and update toast in `src/components/layout/Pwa.tsx`. App colours and short name: `site.app` in `src/seo/site.ts`.
- SEO: `src/seo/site.ts` (site settings, `absoluteUrl`), `src/seo/head.ts`, `src/seo/Seo.tsx`.
- UI kit: `src/components/ui/` (import from `@/components/ui`). Layout: `src/components/layout/`. Calculator widgets: `src/components/calc/`, math in `src/lib/finance.ts`.
- Peer-to-peer share tools: `src/lib/share/` (WebRTC peers, MQTT signalling, pairing codes), hooks in `src/components/share/`.

## Adding a tool

1. Add an entry to a category's `tools` in `src/data/data.ts`.
2. Create the page under `src/pages/<category>/`.
3. Register it in `TOOL_PAGES` in `src/routes.tsx` under the same `id`, with a `webpackChunkName` of `tool-<id>`.

## Conventions

- Path alias `@/` maps to `src/`.
- Styles are SCSS modules (`*.module.scss`), class names in camelCase. Theme tokens are in `src/styles/_theme.scss`.
- Code must render in Node at build time. Guard `window`, `document` and other browser APIs (see `typeof window` in `src/lib/share/pairing.ts`). Client-only components use `use(browser())`, as in `src/components/TopLoader.tsx`.
- Client target is modern browser (Babel `target: "defaults"`, Webpack `web`, `es2020`). No polyfills.
- Prettier and ESLint run on commit through Husky and lint-staged.

## Environment

- `.env.defaults` and `.env.example` list the variables. `PUBLIC_URL` sets the base path (for example `/repo/`); `SITE_URL` sets the origin used in canonical URLs, the sitemap and OG images.
- `SEPERATE_FOLDERS=true` puts built assets into subfolders. `WEBPACK_OBFUSCATOR=true` obfuscates the bundle.
- `src/config.ts` builds to `config.js`: runtime settings that can change without a rebuild.
- CI: `.github/workflows/deploy.yml` (GitHub Pages) and `.github/workflows/pr-preview.yml` (deploys each PR under `pr-preview/pr-<n>/`).
