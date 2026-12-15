// Hidden debug line for the measuring point of B87 (NFR-11, AC-41): (1) navigation start → the
// remembered training with "▶ Start" visible, plus (2) tap on "▶ Start" → timer visible; sum ≤ 3 s.
// Switched on with #/?debug=1 (kept for the browser session); never shown otherwise.
import { ref } from 'vue';
import { persistResult } from '../store/persist';
import { run } from './run';
import { X } from './texts.nl';

const KEY = 'o7-debug';
function remember(): void {
  try {
    if (/[?&]debug=1\b/.test(location.hash)) sessionStorage.setItem(KEY, '1');
  } catch {
    // no sessionStorage: no debug line
  }
}
remember();
window.addEventListener('hashchange', remember);
function enabled(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let startVisibleAt: number | null = null;
export const debugLine = ref<string | null>(null);

const ms = (v: number | null) => (v === null ? '–' : `${Math.round(v)} ms`);
const afterPaint = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));

/** S2b: the remembered training with "▶ Start" is on screen (part 1, from navigation start = 0). */
export function markStartVisible(): void {
  if (startVisibleAt === null) afterPaint(() => (startVisibleAt ??= performance.now()));
}

/** S7: the timer is on screen (part 2, from the tap). */
export function markTimerVisible(): void {
  if (!enabled()) return;
  afterPaint(() => {
    const tap = run.tapAt === null ? null : performance.now() - run.tapAt;
    const sum = startVisibleAt !== null && tap !== null ? startVisibleAt + tap : null;
    debugLine.value = X.debug(ms(startVisibleAt), ms(tap), ms(sum), String(persistResult));
  });
}
