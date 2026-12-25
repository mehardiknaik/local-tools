import { Suspense, useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { Button, Icon, cx } from '@/components/ui';
import { categories, site } from '@/data/data';
import { TopLoader } from '@/components/TopLoader';
import { setSidebarCollapsed, useSidebarCollapsed } from '@/lib/sidebar';
import { ThemeToggle } from './ThemeToggle';
import { InstallButton, PwaToast } from './Pwa';
import style from './AppShell.module.scss';
import { ErrorBoundary } from '../ErrorBoundary';
import Breadcrumb from './Breadcrumb';
import NavlinkLink from '@/assets/images/navlink-link.svg?react';

/** Adds style.active to the link of the current page. */
const linkClass =
  (extra?: string) =>
    ({ isActive }: { isActive: boolean }) =>
      cx(style.link, extra, isActive && style.active);

const Brand = () => (
  <Link to="/" className={style.brand}>
    <span className={style.logo}>
      <Icon name={site.icon} size={18} weight="bold" />
    </span>
    <span className={style.label}>{site.name}</span>
  </Link>
);

/**
 * Page frame: a sidebar listing every category and tool. From 640px wide it is
 * always shown and can collapse to icons only; on narrower screens it is a
 * drawer opened from the top bar.
 */
const AppShell = () => {
  const [open, setOpen] = useState(false);
  const sidebarId = useId();
  const close = () => setOpen(false);
  const collapsed = useSidebarCollapsed();
  // Collapsed, the labels are hidden: show them as tooltips instead.
  const tip = (text: string) => (collapsed ? text : undefined);
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active) return;
    const box = list.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.top >= box.top && item.bottom <= box.bottom) return;
    list.scrollTop += item.top - box.top - (box.height - item.height) / 2;
  }, []);

  // While the drawer is open: Escape closes it, and the page behind does not
  // scroll (html[data-drawer] hides the page scrollbar, see AppShell.module.scss).
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.dataset.drawer = 'open';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      delete root.dataset.drawer;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={style.shell}>
      <Suspense>
        <TopLoader />
      </Suspense>

      <header className={style.topbar}>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls={sidebarId}
          onClick={() => setOpen(true)}>
          <Icon name="menu" size={22} />
        </Button>
        <Brand />
        <div className={style.topbarActions}>
          <InstallButton />
          <ThemeToggle />
        </div>
      </header>

      <div
        className={cx(style.backdrop, open && style.backdropOpen)}
        onClick={close}
        aria-hidden="true"
      />

      <aside id={sidebarId} className={cx(style.sidebar, open && style.open)} aria-label="Tools">
        <div className={style.sidebarHead}>
          <Brand />
          <div className={style.headActions}>
            <InstallButton className={style.desktopOnly} />
            <ThemeToggle className={style.desktopOnly} />
            <Button
              variant="ghost"
              size="icon"
              className={style.desktopOnly}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              aria-controls={sidebarId}
              onClick={() => setSidebarCollapsed(!collapsed)}>
              <Icon name="sidebar" size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={style.closeButton}
              aria-label="Close menu"
              onClick={close}>
              <Icon name="close" size={20} />
            </Button>
          </div>
        </div>

        <nav className={style.nav} onClick={close}>
          <NavLink to="/" end className={linkClass(style.homeLink)}>
            <Icon name="home" size={18} /> <span className={style.label}>All tools</span>
          </NavLink>

          <div ref={listRef} className={style.categories}>
            {categories.map((category) => (
              <div key={category.id} className={style.group}>
                <NavLink
                  to={category.id}
                  end
                  className={linkClass(style.groupTitle)}
                  title={tip(category.title)}>
                  <Icon weight={collapsed ? "bold" : "regular"} name={category.icon} size={18} />{' '}
                  <span className={style.label}>{category.title}</span>
                </NavLink>
                <ul className={style.tools}>
                  {category.tools.map((tool) => (
                    <li key={tool.id} className={style.toolItem}>
                      <NavlinkLink className={style.toolConnector} aria-hidden="true" />
                      <NavLink
                        to={`${category.id}/${tool.slug}`}
                        className={linkClass(style.toolLink)}
                        title={tip(tool.name)}>
                        <Icon name={tool.icon} size={16} />{' '}
                        <span className={style.label}>{tool.name}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <p
          className={style.footer}
          title={tip('Runs in your browser. Your files stay on your devices.')}>
          <Icon name="lock" size={14} />{' '}
          <span className={style.label}>
            Runs in your browser. Your files stay on your devices.
          </span>
        </p>
      </aside>

      <main className={style.main}>
        <Breadcrumb />
        <ScrollRestoration />
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      <PwaToast />
    </div>
  );
};

export default AppShell;
