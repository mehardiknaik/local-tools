import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { Button, Card, Icon, buttonClass } from '@/components/ui';
import { site } from '@/data/data';
import Seo from '@/seo/Seo';
import style from './RouteError.module.scss';

/** A page chunk that failed to download: offline, or an old build replaced by a deploy. */
const isChunkError = (error: unknown) =>
  error instanceof Error &&
  (error.name === 'ChunkLoadError' ||
    /loading (css )?chunk|dynamically imported module/i.test(error.message));

const describe = (error: unknown): { title: string; message: string } => {
  if (isRouteErrorResponse(error)) {
    return { title: `${error.status} ${error.statusText}`, message: String(error.data ?? '') };
  }
  if (isChunkError(error)) {
    return {
      title: 'Page failed to load',
      message: 'Check your connection and reload. The site may also have been updated.'
    };
  }
  return {
    title: 'Something went wrong',
    message: error instanceof Error ? error.message : 'An unexpected error occurred.'
  };
};

/**
 * Route `errorElement`: shown when a page fails to load (its chunk or `lazy`)
 * or throws while rendering. Imported eagerly so it works when chunks do not.
 */
const RouteError = () => {
  const error = useRouteError();
  const { title, message } = describe(error);

  if (!isRouteErrorResponse(error)) console.error('Route error:', error);

  return (
    <div className={style.page}>
      <Seo title={title} description={message} noindex />
      <Card className={style.card}>
        <Icon name="warning" size={48} className={style.icon} />
        <h1 className={style.title}>{title}</h1>
        {message && <p className={style.message}>{message}</p>}
        <div className={style.actions}>
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Link to="/" className={buttonClass({ variant: 'secondary' })}>
            <Icon name="arrowLeft" size={16} /> Back to {site.name}
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default RouteError;
