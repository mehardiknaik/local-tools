import { Link } from 'react-router';
import { Card, Icon, buttonClass } from '@/components/ui';
import { site } from '@/data/data';
import Seo from '@/seo/Seo';
import style from './NotFound.module.scss';

const NotFound = () => (
  <div className={style.page}>
    <Seo
      title="Page not found"
      description="The page you are looking for does not exist."
      noindex
    />
    <Card className={style.card}>
      <h1 className={style.code}>404</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className={buttonClass()}>
        <Icon name="arrowLeft" size={16} /> Back to {site.name}
      </Link>
    </Card>
  </div>
);

export default NotFound;
