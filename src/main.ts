// Entry. The app (with the catalog) is loaded as a separate chunk, so that a failed load can show
// "Kan de oefeningen niet laden" (B105, teksten-bouwfase.md §1) instead of an empty page.
import './ui/app.css';
import './ui/sketch.css';
import './ui/execution.css';
import { KEYS } from './store/storage';
import { T } from './ui/texts.nl';

function somethingRemembered(): boolean {
  try {
    return localStorage.getItem(KEYS.lastTraining) !== null || localStorage.getItem(KEYS.settings) !== null;
  } catch {
    return false;
  }
}

/** Plain DOM, in the S3-M pattern; no Vue needed, so it also works when the app chunk is missing. */
function showLoadError(): void {
  const root = document.getElementById('app')!;
  root.replaceChildren();
  const frame = document.createElement('div');
  frame.className = 'app theme-light';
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
  title.textContent = T.loadErrorTitle;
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
  retry.className = 'btn prim big full';
  retry.textContent = T.loadErrorRetry;
  retry.addEventListener('click', () => location.reload());
  body.append(box, retry);
  frame.append(head, body);
  root.append(frame);
}

import('./bootstrap').then(
  (m) => m.mount(),
  () => showLoadError(),
);
