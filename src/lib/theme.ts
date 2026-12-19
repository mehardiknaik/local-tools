import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
/** The user's choice: a fixed theme, or 'auto' to follow the system. */
export type ThemePreference = Theme | 'auto';

/** localStorage key. index.html reads the same key before the page paints. */
export const THEME_KEY = 'local-tools:theme';

const listeners = new Set<() => void>();

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** The saved choice; 'auto' when html has no data-theme. */
const readPreference = (): ThemePreference => {
  const set = document.documentElement.dataset.theme;
  return set === 'light' || set === 'dark' ? set : 'auto';
};

/** The theme in use: the saved choice, else the system preference. */
const readTheme = (): Theme => {
  const pref = readPreference();
  const theme: Theme = pref === 'auto' ? systemTheme() : pref;
  document?.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === 'dark' ? '#4f378b' : '#eaddff');
  return theme
};

/** Fixes the theme, or with 'auto' clears the choice so the system preference applies. */
export const setTheme = (pref: ThemePreference) => {
  const root = document.documentElement;
  if (pref === 'auto') delete root.dataset.theme;
  else root.dataset.theme = pref;
  try {
    if (pref === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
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

/** Current choice; 'auto' while prerendering. */
export const useThemePreference = () =>
  useSyncExternalStore(subscribe, readPreference, () => 'auto' as ThemePreference);
