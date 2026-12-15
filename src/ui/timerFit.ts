// K39, A12 (stijl-kalklijn.md §3): the timer is 124 px; if "00:00" in the font that is actually loaded is
// wider than the room for it, it gets the class tmr--fallback (108 px). Measured once, at the start of
// the timer screen, after the font has had its chance to load. No guessing which font is there.
import { ref } from 'vue';

/** The rule itself, apart from the DOM: wider than the room → fall back. */
export function needsFallback(textWidth: number, room: number): boolean {
  return textWidth > room;
}

/** Width of `text` in the computed font of `el`, via a canvas (no layout change, CSP-safe). */
function textWidth(el: HTMLElement, text: string, size: string): number | null {
  const cs = getComputedStyle(el);
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return null;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size} ${cs.fontFamily}`;
  return ctx.measureText(text).width;
}

/** The room: the inner width of the parent (332 px on a 360 px screen with 14 px margins). */
function roomFor(el: HTMLElement): number {
  const parent = el.parentElement ?? el;
  const cs = getComputedStyle(parent);
  return parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}

export const timerFallback = ref(false);
/** Width measured at the last check, for the debug line and tests. */
export const timerMeasure = ref<{ width: number; room: number } | null>(null);

/** Call once when the timer element is on screen. Always measures at the full size (--fs-timer). */
export async function fitTimer(el: HTMLElement): Promise<void> {
  const size = getComputedStyle(el).getPropertyValue('--fs-timer').trim() || '124px';
  try {
    const cs = getComputedStyle(el);
    await document.fonts.load(`${cs.fontWeight} ${size} ${cs.fontFamily}`, '00:00');
  } catch {
    // the font did not load: measure what is there (the fallback stack)
  }
  if (!el.isConnected) return;
  const width = textWidth(el, '00:00', size);
  if (width === null) return;
  const room = roomFor(el);
  timerMeasure.value = { width, room };
  timerFallback.value = needsFallback(width, room);
}
