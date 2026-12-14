import { Badge, Icon, cardClass } from '@/components/ui';
import ToolCard from '@/components/layout/ToolCard';
import { getCategory } from '@/data/data';
import Seo from '@/seo/Seo';
import style from './Catalog.module.scss';

/** One category: heading, its tools, and how they work. Used for every category route. */
const Category = ({ id }: { id: string }) => {
  const category = getCategory(id);
  return (
    <div className={style.page}>
      <Seo title={category.pageTitle} description={category.pageDesc} />

      <header className={style.hero}>
        <span className={style.heroIcon}>
          <Icon name={category.icon} size={40} />
        </span>
        <h1 className={style.title}>{category.heading}</h1>
        <p className={style.subheading}>{category.subheading}</p>
        {category.note && (
          <Badge tone="warning">
            <Icon name="link" size={12} /> {category.note}
          </Badge>
        )}
      </header>

      <nav aria-label={category.title} className={style.tools}>
        {category.tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </nav>

      {category.steps && (
        <section>
          <h2 className={style.sectionTitle}>How it works</h2>
          <ol className={style.steps}>
            {category.steps.map((step) => (
              <li key={step.title} className={cardClass()}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};

export default Category;
