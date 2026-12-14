import { Link } from 'react-router';
import { Icon } from '@/components/ui';
import ToolCard from '@/components/layout/ToolCard';
import { categories, site } from '@/data/data';
import Seo from '@/seo/Seo';
import style from './Catalog.module.scss';

/** Every category, with its tools. */
const Home = () => (
  <div className={style.page}>
    <Seo
      description={site.pageDesc}
      keywords={['local tools', 'browser tools', 'no upload', ...categories.map((c) => c.title)]}
    />

    <header className={style.hero}>
      <span className={style.heroIcon}>
        <Icon name={site.icon} size={40} />
      </span>
      <h1 className={style.title}>{site.heading}</h1>
      <p className={style.subheading}>{site.subheading}</p>
    </header>

    {categories.map((category) => (
      <section key={category.id} className={style.category} aria-labelledby={`cat-${category.id}`}>
        <div className={style.categoryHeader}>
          <h2 id={`cat-${category.id}`}>
            <Icon name={category.icon} size={24} className={style.categoryIcon} />
            {category.title}
          </h2>
          <Link to={category.href}>
            View all <Icon name="arrowRight" size={14} />
          </Link>
        </div>
        <div className={style.tools}>
          {category.tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>
    ))}
  </div>
);

export default Home;
