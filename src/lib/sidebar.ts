import { useSyncExternalStore } from 'react';

/** localStorage key. index.html reads the same key before the page paints. */
export const SIDEBAR_KEY = 'local-tools:sidebar';

const listeners = new Set<() => void>();

const readCollapsed = () => document.documentElement.dataset.sidebar === 'collapsed';

/** Collapse the sidebar to icons only (screens from 640px wide), or expand it. */
export const setSidebarCollapsed = (collapsed: boolean) => {
  const root = document.documentElement;
  if (collapsed) root.dataset.sidebar = 'collapsed';
  else delete root.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded');
  } catch {
    // Storage blocked: the choice lasts until the page is closed.
  }
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether the sidebar is collapsed; false while prerendering. */
export const useSidebarCollapsed = () => useSyncExternalStore(subscribe, readCollapsed, () => false);
