import type { ReactNode } from 'react';
import { Icon } from '@/components/ui';
import { type Tool } from '@/data/data';
import Seo from '@/seo/Seo';
import style from './ToolLayout.module.scss';

/** Heading, SEO and back link shared by every tool page. */
const ToolLayout = ({
  tool,
  footer,
  children
}: {
  tool: Tool;
  /** Small print under the tool, e.g. a privacy note. */
  footer?: ReactNode;
  children: ReactNode;
}) => {
  return (
    <div className={style.page}>
      <Seo title={tool.pageTitle} description={tool.pageDesc} keywords={tool.keywords} />
      <header className={style.hero}>
        <span className={style.heroIcon}>
          <Icon name={tool.icon} size={28} />
        </span>
        <div>
          <h1 className={style.title}>{tool.name}</h1>
          <p className={style.desc}>{tool.desc}</p>
        </div>
      </header>
      {children}
      {footer && <div className={style.footer}>{footer}</div>}
    </div>
  );
};

export default ToolLayout;
