import { createElement } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router';
import { buildHeadTags, resolveSeo, SeoProps } from '@/seo/head';

/**
 * Declare a page's SEO data. Rendered with react-helmet-async: on React 19 the
 * <title>, <meta> and <link> tags are hoisted into <head> by React itself, both
 * in the prerendered HTML and on client navigation.
 */
const Seo = (props: SeoProps) => {
  const { pathname } = useLocation();
  const tags = buildHeadTags(resolveSeo(props, pathname));
  return (
    <Helmet>
      {tags.map(({ tag, attrs, content }, i) => createElement(tag, { key: i, ...attrs }, content))}
    </Helmet>
  );
};

export default Seo;
