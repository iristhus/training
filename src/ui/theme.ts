// Which theme a screen gets (B86): the chosen theme only within THEME_SCOPE; otherwise light.
import { THEME_SCOPE } from '../config';

export function themeFor(
  isExecution: boolean,
  chosen: 'light' | 'dark',
  scope: 'execution' | 'app' = THEME_SCOPE,
): 'light' | 'dark' {
  return scope === 'app' || isExecution ? chosen : 'light';
}

/** Status bar colour per theme: the header colour --c-header (K46, stijl-kalklijn.md §12.4). */
export const THEME_COLOR = { light: '#0B5D2A', dark: '#11261A' } as const;

/**
 * Puts the theme class on <html> (A13): page background, icons and sketch patterns follow it.
 * Also sets <meta name="theme-color">, so the status bar follows the app theme (K46, W-08).
 */
export function applyThemeToDocument(theme: 'light' | 'dark', root: HTMLElement = document.documentElement): void {
  root.classList.toggle('theme-dark', theme === 'dark');
  root.classList.toggle('theme-light', theme === 'light');
  root.ownerDocument.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}
