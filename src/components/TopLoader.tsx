import { use, useEffect, useSyncExternalStore } from 'react';
import style from './TopLoader.module.scss';
import { browser } from 'react-dom';

type Status = 'idle' | 'loading' | 'done';

/** Shared state: how many <PageLoading /> fallbacks are on screen. */
let active = 0;
let status: Status = 'idle';
let resetTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setStatus(next: Status) {
  status = next;
  listeners.forEach((listener) => listener());
}

export function start() {
  active += 1;
  clearTimeout(resetTimer);
  if (active === 1) setStatus('loading');
}

export function done() {
  active = Math.max(0, active - 1);
  if (active > 0) return;
  setStatus('done');
  // Back to idle after the finish animation, ready for the next navigation.
  resetTimer = setTimeout(() => setStatus('idle'), 500);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Thin progress bar fixed to the top of the page. Render it once, e.g. in the layout. */
export const TopLoader = () => {
  use(browser())
  const current = useSyncExternalStore(
    subscribe,
    () => status,
    () => 'idle' as Status
  );
  const className = current === 'idle' ? style.bar : `${style.bar} ${style[current]}`;
  return <div className={className} aria-hidden="true" />;
};

/**
 * Suspense fallback that runs the top loader while it is shown.
 *
 * @example
 * <Suspense fallback={<PageLoading />}><LazyPage /></Suspense>
 */
export const PageLoading = () => {
  useEffect(() => {
    start();
    return done;
  }, []);
  return null;
};
