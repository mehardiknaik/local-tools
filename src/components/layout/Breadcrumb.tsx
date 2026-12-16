import { Fragment } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '@/components/ui';
import { categories } from '@/data/data';
import style from './Breadcrumb.module.scss';

interface Crumb {
  label: string;
  to: string;
}

/** Trail from the home page to the current category or tool, built from the URL. */
const Breadcrumb = () => {
  const { pathname } = useLocation();
  const [categoryId, toolSlug] = pathname.split('/').filter(Boolean);

  const category = categories.find((c) => c.id === categoryId);
  if (!category) return null;

  const crumbs: Crumb[] = [
    { label: 'All tools', to: '/' },
    { label: category.title, to: `/${category.id}` }
  ];
  const tool = toolSlug && category.tools.find((t) => t.slug === toolSlug);
  if (tool) crumbs.push({ label: tool.name, to: `/${category.id}/${tool.slug}` });

  return (
    <nav aria-label="Breadcrumb" className={style.breadcrumb}>
      <ol className={style.list}>
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={crumb.to}>
              {i > 0 && (
                <li aria-hidden="true" className={style.separator}>
                  <Icon name="caretRight" size={12} />
                </li>
              )}
              <li>
                {last ? (
                  <span aria-current="page" className={style.current}>
                    {crumb.label}
                  </span>
                ) : (
                  <Link to={crumb.to} className={style.link}>
                    {i === 0 && <Icon name="home" size={14} />}
                    {crumb.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
