import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/** localStorage key. index.html reads the same key before the page paints. */
export const THEME_KEY = 'local-tools:theme';

const listeners = new Set<() => void>();

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** The theme in use: the saved choice, else the system preference. */
const readTheme = (): Theme => {
  const set = document.documentElement.dataset.theme;
  const theme: Theme = set === 'light' || set === 'dark' ? set : systemTheme();
  document?.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === 'dark' ? '#4f378b' : '#eaddff');
  return theme
};

export const setTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts until the page is closed.
  }
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', listener);
  };
};

/** Current theme; 'dark' while prerendering, as no document exists then. */
export const useTheme = () => useSyncExternalStore(subscribe, readTheme, () => 'dark' as Theme);
