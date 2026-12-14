import type { HTMLAttributes, ReactNode } from 'react';
import style from './Card.module.scss';
import { cx } from './cx';

/** Class of a card surface, for links or buttons styled as a card. */
export const cardClass = (interactive = false, className?: string) =>
  cx(style.card, interactive && style.interactive, className);

const Card = ({ className, ...rest }: HTMLAttributes<HTMLElement>) => (
  <section className={cardClass(false, className)} {...rest} />
);

export const CardHeader = ({
  icon,
  title,
  description,
  action
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) => (
  <div className={style.header}>
    {icon}
    <div className={style.headerText}>
      <h2 className={style.title}>{title}</h2>
      {description && <p className={style.description}>{description}</p>}
    </div>
    {action}
  </div>
);

export default Card;
