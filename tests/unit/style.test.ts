// Style A "Kalklijn" (B147, B152): no characters or emoji in the UI texts (K37), the K39 timer rule,
// the K34 label, and the contrast of every token pair in stijl-kalklijn.md §6, computed from the CSS
// the app ships (so a changed token that breaks a pair fails here; axe does not check SVG or stripes).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { T, X } from '../../src/ui/texts.nl';
import { needsFallback } from '../../src/ui/timerFit';

/** All string values of an object, also those returned by functions called with sample arguments. */
function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o];
  if (typeof o === 'function') {
    try {
      const r = (o as (...a: unknown[]) => unknown)('2026-12-14 18:40', 6, 7, 'x');
      return typeof r === 'string' ? [r] : [];
    } catch {
      return [];
    }
  }
  if (o && typeof o === 'object') return Object.values(o).flatMap(strings);
  return [];
}

describe('K37: no characters or emoji in the UI texts', () => {
  // the list from stijl-kalklijn.md §4, plus the emoji ranges
  const forbidden = /[▶⚙❚▸🔔📳←✕›↗⚠✓◀▼⏱]|\p{Extended_Pictographic}/u;
  it('no source file under src/ contains them (templates, scripts, comments)', () => {
    const root = new URL('../../src/', import.meta.url).pathname;
    const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.(vue|ts|css)$/.test(f));
    expect(files.length).toBeGreaterThan(30);
    const hits = files.filter((f) => forbidden.test(readFileSync(join(root, f), 'utf8')));
    expect(hits).toEqual([]);
  });
  it('T and X contain none of them', () => {
    const all = [...strings(T), ...strings(X)];
    expect(all.length).toBeGreaterThan(100);
    expect(all.filter((s) => forbidden.test(s))).toEqual([]);
  });
});

describe('K39: timer 124 px, or 108 px when the time does not fit', () => {
  it('falls back only when wider than the room', () => {
    expect(needsFallback(298, 332)).toBe(false);
    expect(needsFallback(332, 332)).toBe(false);
    expect(needsFallback(334, 332)).toBe(true);
  });
});

describe('K34: the back button of the cheat sheet names the remaining time', () => {
  it('as in ontwerp v5 S9a', () => {
    expect(X.backToTimerLabel(492_000)).toBe('Terug naar de timer, nog 8 minuten 12');
    expect(X.backToTimerLabel(65_000)).toBe('Terug naar de timer, nog 1 minuut 5');
  });
});

// ---------- contrast (WCAG formula), from the shipped CSS ----------
function tokens(css: string, selector: RegExp): Record<string, string> {
  const block = selector.exec(css)?.[1] ?? '';
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const appCss = readFileSync(new URL('../../src/ui/app.css', import.meta.url), 'utf8');
const skCss = readFileSync(new URL('../../src/ui/sketch.css', import.meta.url), 'utf8');
const light = {
  ...tokens(appCss, /:root,\s*\.theme-light\s*\{([^}]*)\}/),
  ...tokens(skCss, /:root,\s*\.theme-light\s*\{([^}]*)\}/),
};
const dark = { ...tokens(appCss, /\.theme-dark\s*\{([^}]*)\}/), ...tokens(skCss, /\.theme-dark\s*\{([^}]*)\}/) };

function lum(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function resolve(set: Record<string, string>, name: string): string {
  const v = set[name];
  if (!v) throw new Error(`token ${name} missing`);
  const ref = /^var\((--[\w-]+)\)$/.exec(v);
  return ref ? resolve(set, ref[1]) : v;
}

// stijl-kalklijn.md §6: text, graphic and sketch pairs that must reach 4.5:1 (project requirement)
const PAIRS: [string, string][] = [
  ['--c-text', '--c-bg'],
  ['--c-text', '--c-surface'],
  ['--c-text-2', '--c-bg'],
  ['--c-text-2', '--c-surface'],
  ['--c-on-header', '--c-header'],
  ['--c-on-primary', '--c-primary'],
  ['--c-hstart-text', '--c-hstart-bg'],
  ['--c-on-cheat', '--c-cheat'],
  ['--c-link', '--c-bg'],
  ['--c-link', '--c-surface'],
  ['--c-ok-text', '--c-ok-bg'],
  ['--c-warn-text', '--c-warn-bg'],
  ['--c-warn-text', '--c-surface'],
  ['--c-warn-text', '--c-bg'],
  ['--c-disabled-text', '--c-surface'],
  ['--c-on-block', '--c-block-1'],
  ['--c-on-block', '--c-block-2'],
  ['--c-on-match', '--c-match'],
  ['--c-on-closing', '--c-closing'],
  ['--c-chalk', '--c-header'],
  ['--c-chalk', '--c-header-edge'],
  ['--c-primary', '--c-bg'],
  ['--c-primary', '--c-surface'],
  ['--c-rule', '--c-surface'],
  ['--c-rule', '--c-bg'],
  ['--c-disabled-border', '--c-surface'],
  ['--c-warn-border', '--c-warn-bg'],
  ['--c-warn-border', '--c-surface'],
  ['--c-prog-done', '--c-bg'],
  ['--c-prog-now', '--c-bg'],
  ['--c-prog-todo', '--c-bg'],
  ['--c-cheat-edge', '--c-bg'],
  ['--sk-line', '--sk-mow-1'],
  ['--sk-line', '--sk-paper'],
  ['--sk-cone', '--sk-mow-1'],
  ['--sk-cone', '--sk-paper'],
  ['--sk-ball', '--sk-mow-1'],
  ['--sk-ring', '--sk-mow-1'],
  ['--sk-ring', '--sk-a'],
  ['--sk-ring', '--sk-b'],
  ['--sk-ring', '--sk-trainer'],
  ['--sk-move', '--sk-mow-1'],
  ['--sk-move', '--sk-paper'],
  ['--sk-ball-ink', '--sk-ball'],
  ['--sk-label', '--sk-paper'],
  ['--sk-label', '--sk-mow-1'],
  ['--sk-inv', '--sk-a'],
  ['--sk-inv', '--sk-b'],
  ['--sk-inv', '--sk-trainer'],
];

describe('stijl-kalklijn.md §6: every pair >= 4.5:1, in light and in dark', () => {
  for (const [name, set] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    it(name, () => {
      const low = PAIRS.map(([fg, bg]) => ({
        pair: `${fg} / ${bg}`,
        r: Math.round(ratio(resolve(set, fg), resolve(set, bg)) * 10) / 10,
      })).filter((p) => p.r < 4.5);
      expect(low).toEqual([]);
    });
  }
  it('matches the lowest values the designer computed', () => {
    expect(ratio(resolve(light, '--c-ok-text'), resolve(light, '--c-ok-bg'))).toBeCloseTo(6.7, 1);
    expect(ratio(resolve(light, '--c-prog-todo'), resolve(light, '--c-bg'))).toBeCloseTo(4.7, 1);
    expect(ratio(resolve(dark, '--c-on-block'), resolve(dark, '--c-block-2'))).toBeCloseTo(7.6, 1);
  });
});
