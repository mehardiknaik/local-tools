import { absoluteUrl, site } from '@/seo/site';

export interface SeoProps {
  /** Page title. Wrapped with site.titleTemplate. */
  title?: string;
  description?: string;
  /** Canonical path inside the app. Defaults to the current location. */
  path?: string;
  /**
   * Social image. Absolute URL, an imported asset (`import img from './og.png'`)
   * or a path from the site origin. Omit to auto-generate one at build time.
   */
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article' | 'profile';
  noindex?: boolean;
  keywords?: string[];
  /** Extra JSON-LD objects (schema.org). */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  article?: {
    publishedTime?: string;
    modifiedTime?: string;
    author?: string;
    section?: string;
    tags?: string[];
  };
}

export interface ResolvedSeo {
  /** Full document title (template applied). */
  title: string;
  /** Page title without the template, used on social images. */
  pageTitle: string;
  description: string;
  path: string;
  url: string;
  image?: string;
  imageAlt: string;
  imageWidth?: number;
  imageHeight?: number;
  type: string;
  noindex: boolean;
  keywords: string[];
  jsonLd: Record<string, unknown>[];
  article?: SeoProps['article'];
  /** Set when the build should generate this page's social image (path under dist/). */
  ogImageFile?: string;
}

export interface HeadTag {
  tag: 'title' | 'meta' | 'link' | 'script';
  attrs: Record<string, string>;
  content?: string;
}

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

function ogSlug(path: string): string {
  const slug = path
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .toLowerCase();
  return slug || 'index';
}

function resolveImage(image: string): string {
  if (/^https?:\/\//i.test(image)) return image;
  return new URL(image, `${site.url}/`).href;
}

export function resolveSeo(props: SeoProps, currentPath: string): ResolvedSeo {
  const path = props.path ?? currentPath;
  const noindex = !!props.noindex;
  const title = props.title ? site.titleTemplate.replace('%s', props.title) : site.defaultTitle;
  const description = props.description ?? site.description;
  const resolved: ResolvedSeo = {
    title,
    pageTitle: props.title ?? site.defaultTitle,
    description,
    path,
    url: absoluteUrl(path),
    imageAlt: props.imageAlt ?? props.title ?? site.name,
    type: props.type ?? 'website',
    noindex,
    keywords: props.keywords ?? site.keywords,
    jsonLd: [],
    article: props.article
  };

  const explicitImage = props.image ?? site.defaultImage;
  if (explicitImage) {
    resolved.image = resolveImage(explicitImage);
  } else if (!noindex) {
    resolved.ogImageFile = `og/${ogSlug(path)}.png`;
    resolved.image = absoluteUrl(`/${resolved.ogImageFile}`);
    resolved.imageWidth = OG_IMAGE_WIDTH;
    resolved.imageHeight = OG_IMAGE_HEIGHT;
  }

  const page: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': resolved.type === 'article' ? 'Article' : 'WebPage',
    url: resolved.url,
    name: title,
    description,
    inLanguage: site.locale.replace('_', '-'),
    isPartOf: { '@type': 'WebSite', name: site.name, url: absoluteUrl('/') }
  };
  if (resolved.image) page.image = resolved.image;
  if (resolved.type === 'article') {
    page.headline = props.title ?? title;
    if (props.article?.publishedTime) page.datePublished = props.article.publishedTime;
    if (props.article?.modifiedTime) page.dateModified = props.article.modifiedTime;
    if (props.article?.author) page.author = { '@type': 'Person', name: props.article.author };
  }
  resolved.jsonLd.push(page);
  if (path === '/') {
    resolved.jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: site.name,
      url: absoluteUrl('/'),
      description: site.description
    });
  }
  if (props.jsonLd) resolved.jsonLd.push(...[props.jsonLd].flat());

  return resolved;
}

export function buildHeadTags(seo: ResolvedSeo): HeadTag[] {
  const meta = (key: 'name' | 'property', name: string, content?: string | number): HeadTag[] =>
    content === undefined || content === ''
      ? []
      : [{ tag: 'meta', attrs: { [key]: name, content: String(content) } }];

  const tags: HeadTag[] = [
    { tag: 'title', attrs: {}, content: seo.title },
    ...meta('name', 'description', seo.description),
    ...meta('name', 'keywords', seo.keywords.join(', ')),
    ...meta(
      'name',
      'robots',
      seo.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    ),
    { tag: 'link', attrs: { rel: 'canonical', href: seo.url } },

    // Open Graph (Facebook, LinkedIn, WhatsApp, Slack, Discord...)
    ...meta('property', 'og:type', seo.type),
    ...meta('property', 'og:site_name', site.name),
    ...meta('property', 'og:locale', site.locale),
    ...meta('property', 'og:title', seo.title),
    ...meta('property', 'og:description', seo.description),
    ...meta('property', 'og:url', seo.url),
    ...meta('property', 'og:image', seo.image),
    ...(seo.image
      ? [
          ...meta('property', 'og:image:alt', seo.imageAlt),
          ...meta('property', 'og:image:width', seo.imageWidth),
          ...meta('property', 'og:image:height', seo.imageHeight)
        ]
      : []),

    // Twitter / X
    ...meta('name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary'),
    ...meta('name', 'twitter:title', seo.title),
    ...meta('name', 'twitter:description', seo.description),
    ...meta('name', 'twitter:image', seo.image),
    ...(seo.image ? meta('name', 'twitter:image:alt', seo.imageAlt) : []),
    ...meta('name', 'twitter:site', site.twitter),
    ...meta('name', 'twitter:creator', site.twitter)
  ];

  if (seo.type === 'article' && seo.article) {
    const a = seo.article;
    tags.push(
      ...meta('property', 'article:published_time', a.publishedTime),
      ...meta('property', 'article:modified_time', a.modifiedTime),
      ...meta('property', 'article:author', a.author),
      ...meta('property', 'article:section', a.section),
      ...(a.tags ?? []).flatMap((t) => meta('property', 'article:tag', t))
    );
  }

  for (const data of seo.jsonLd) {
    tags.push({
      tag: 'script',
      attrs: { type: 'application/ld+json' },
      // Escape < so the JSON cannot close the script element.
      content: JSON.stringify(data).replace(/</g, '\\u003c')
    });
  }

  return tags;
}
