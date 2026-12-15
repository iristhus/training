// Entry. The app (with the catalog) is loaded as a separate chunk, so that a failed load can show
// "Kan de oefeningen niet laden" (B105, teksten-bouwfase.md §1) instead of an empty page.
import './ui/app.css';
import './ui/sketch.css';
import './ui/execution.css';
import { KEYS } from './store/storage';
import { T } from './ui/texts.nl';
import { applyThemeToDocument } from './ui/theme';

function somethingRemembered(): boolean {
  try {
    return localStorage.getItem(KEYS.lastTraining) !== null || localStorage.getItem(KEYS.settings) !== null;
  } catch {
    return false;
  }
}

/** The stored theme (B144), read without the app chunk; light when unknown (B116). */
function storedTheme(): 'light' | 'dark' {
  try {
    const s = JSON.parse(localStorage.getItem(KEYS.settings) ?? 'null') as { theme?: unknown } | null;
    return s?.theme === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** An icon from the sprite in index.html (K37). */
function icon(name: string, size: number): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ic');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

/** Plain DOM, in the S3-M pattern; no Vue needed, so it also works when the app chunk is missing. */
function showLoadError(): void {
  const root = document.getElementById('app')!;
  root.replaceChildren();
  const frame = document.createElement('div');
  const theme = storedTheme();
  applyThemeToDocument(theme);
  frame.className = `app theme-${theme}`;
  const screen = document.createElement('div');
  screen.className = 'screen-frame';
  const head = document.createElement('header');
  head.className = 'ph-head';
  const h1 = document.createElement('h1');
  h1.textContent = T.appTitle;
  head.append(h1);
  const body = document.createElement('main');
  body.className = 'ph-body';
  const box = document.createElement('div');
  box.className = 'warn warn-big';
  box.setAttribute('role', 'alert');
  const title = document.createElement('p');
  title.className = 'warn-title';
  title.append(icon('warn', 24), T.loadErrorTitle);
  const text = document.createElement('p');
  text.textContent = T.loadErrorText;
  box.append(title, text);
  if (somethingRemembered()) {
    const kept = document.createElement('p');
    kept.textContent = T.loadErrorKept;
    box.append(kept);
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn prim big';
  retry.append(icon('retry', 22), T.loadErrorRetry);
  retry.addEventListener('click', () => location.reload());
  body.append(box, retry);
  screen.append(head, body);
  frame.append(screen);
  root.append(frame);
}

import('./bootstrap').then(
  (m) => m.mount(),
  () => showLoadError(),
);
