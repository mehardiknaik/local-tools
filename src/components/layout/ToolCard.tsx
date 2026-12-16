import { Link } from 'react-router';
import { Icon, cardClass, cx } from '@/components/ui';
import type { Tool } from '@/data/data';
import style from './ToolCard.module.scss';

/** Link to a tool, as a card. */
const ToolCard = ({ tool }: { tool: Tool }) => (
  <Link to={`/${tool.categoryId}/${tool.slug}`} className={cx(cardClass(true), style.card)}>
    <span className={style.icon}>
      <Icon name={tool.icon} size={20} />
    </span>
    <span className={style.name}>{tool.name}</span>
    <span className={style.desc}>{tool.desc}</span>
  </Link>
);

export default ToolCard;
