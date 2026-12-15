// Which theme a screen gets (B86): the chosen theme only within THEME_SCOPE; otherwise light.
import { THEME_SCOPE } from '../config';

export function themeFor(
  isExecution: boolean,
  chosen: 'light' | 'dark',
  scope: 'execution' | 'app' = THEME_SCOPE,
): 'light' | 'dark' {
  return scope === 'app' || isExecution ? chosen : 'light';
}

/** Puts the theme class on <html> (A13): page background, icons and sketch patterns follow it. */
export function applyThemeToDocument(theme: 'light' | 'dark', root: HTMLElement = document.documentElement): void {
  root.classList.toggle('theme-dark', theme === 'dark');
  root.classList.toggle('theme-light', theme === 'light');
}
