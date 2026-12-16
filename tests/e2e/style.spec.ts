// Style A "Kalklijn" (B147, B148, B152) on the production build with the approved catalog (catalog/):
// font, timer size (K39), tabular figures (A12), the shared sketch patterns (A13), no scrolling with the
// real names (B43), and contrast in the dialogs that the other specs do not open.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PREFIX = 'o7:/training/';
const MIN = 60_000;
const catalog = JSON.parse(readFileSync(new URL('../../catalog/exercises.json', import.meta.url), 'utf8')) as {
  exercises: { id: string; name: string }[];
};
const ids = catalog.exercises.map((e) => e.id);
/** The two longest names: the worst case for the timer (NU and DAARNA). */
const longest = [...catalog.exercises].sort((a, b) => b.name.length - a.name.length).map((e) => e.id);

/** A schema 3 training (W-04): the given exercise blocks of 10 min (block 1 adjustable), then the match. */
function training(childCount: number, blocks: string[], block1Seconds = 600) {
  return {
    schemaVersion: 3,
    childCount,
    createdAt: '2026-12-14 18:40',
    blocks: blocks.map((exerciseId, i) => ({ exerciseId, durationSeconds: i === 0 ? block1Seconds : 600 })),
    match: { durationSeconds: 900 },
  };
}
/** A static file of the same origin: no app runs there, so no running training is saved on pagehide. */
const cssFile = readdirSync(new URL('../../dist/assets', import.meta.url)).find((f) => f.endsWith('.css'))!;
async function seed(
  page: Page,
  count: number,
  blocks: string[],
  theme: 'light' | 'dark' = 'light',
  opts: { room?: { length: number; width: number }; block1Seconds?: number } = {},
) {
  await page.goto(`${appUrl('production')}assets/${cssFile}`);
  await page.evaluate(
    ({ p, t, theme, room }) => {
      localStorage.clear();
      localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
      localStorage.setItem(
        `${p}:settings`,
        JSON.stringify({ schemaVersion: 1, room, theme, sound: true, vibration: true }),
      );
    },
    {
      p: PREFIX,
      t: training(count, blocks, opts.block1Seconds),
      theme,
      room: opts.room ?? { length: 34, width: 25 },
    },
  );
  await page.goto(appUrl('production'));
}
const noScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1);
/** Width of the timer text itself (not of the full-width element). */
const timerTextWidth = (page: Page) =>
  page.getByTestId('remaining').evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect().width;
  });

test.beforeEach(async ({ page }) => {
  await trackCspViolations(page);
});

test('K36, A11: Barlow Condensed is loaded from the own address under the CSP; timer 124 px with tabular figures (K39, A12)', async ({
  page,
}) => {
  const done = watchConsole(page);
  const fonts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fonts.push(new URL(r.url()).pathname);
  });
  await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
  await seed(page, 6, ids.slice(0, 4));
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/#\/uitvoeren$/);
  expect(await page.evaluate(() => document.fonts.check('700 124px "Barlow Condensed"'))).toBe(true);
  expect(fonts).toEqual([
    expect.stringMatching(/^\/training\/assets\/barlow-condensed-latin-700-normal-[\w-]+\.woff2$/),
  ]);
  const time = page.getByTestId('remaining');
  await expect(time).toHaveCSS('font-size', '124px');
  await expect(time).not.toHaveClass(/tmr--fallback/);
  // A12: tabular figures, so the width does not change with the digits
  await expect(time).toHaveText('10:00');
  const w1 = await timerTextWidth(page);
  await page.clock.runFor(19_000);
  await expect(time).toHaveText('09:41');
  const w2 = await timerTextWidth(page);
  await page.clock.runFor(3 * MIN + 30_000);
  await expect(time).toHaveText('06:11');
  const w3 = await timerTextWidth(page);
  expect(Math.abs(w2 - w1)).toBeLessThan(0.5);
  expect(Math.abs(w3 - w1)).toBeLessThan(0.5);
  expect(w1).toBeLessThanOrEqual(332);
  await expectNoCspViolations(page);
  done();
});

test('K39: without the font file the timer still fits; 108 px exactly when the fallback font is too wide', async ({
  page,
}) => {
  await page.route('**/*.woff2', (r) => r.abort());
  await seed(page, 6, ids.slice(0, 4));
  await page.getByTestId('start').click();
  const time = page.getByTestId('remaining');
  await expect(time).toBeVisible();
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.waitForTimeout(300);
  const r = await time.evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    const cs = getComputedStyle(el);
    ctx.font = `700 124px ${cs.fontFamily}`;
    const room = el.parentElement!.clientWidth - 28;
    return { at124: ctx.measureText('00:00').width, room, fallback: el.classList.contains('tmr--fallback') };
  });
  // The decision follows the measurement; whether 108 px then fits depends on the fallback font of the
  // machine (K39 promises the measurement, not the fit), so nothing more is asserted here.
  expect(r.fallback).toBe(r.at124 > r.room);
});

test('K39: when the time does not fit in the room, the timer gets tmr--fallback and 108 px', async ({ page }) => {
  // 280 px wide: the room is 252 px, narrower than "00:00" in Barlow at 124 px (258.8 px)
  await page.setViewportSize({ width: 280, height: 780 });
  await seed(page, 6, ids.slice(0, 4));
  await page.getByTestId('start').click();
  const time = page.getByTestId('remaining');
  await expect(time).toHaveClass(/tmr--fallback/);
  await expect(time).toHaveCSS('font-size', '108px');
});

/** Colours along a horizontal line through the field of the sketch, read from a real screenshot. */
async function fieldColours(page: Page): Promise<string[]> {
  const sketch = page.locator('.sheet-body .sketch').first();
  const field = sketch.locator('svg .field').first();
  const sb = (await sketch.boundingBox())!;
  const fb = (await field.boundingBox())!;
  const png = (await sketch.screenshot()).toString('base64');
  return page.evaluate(
    async ({ png, y, x0, x1, cssWidth }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const k = img.width / cssWidth; // the screenshot is in device pixels
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const out = new Set<string>();
      for (let x = x0; x < x1; x += 2) {
        const [r, g, b] = ctx.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data;
        out.add(`${r},${g},${b}`);
      }
      return [...out];
    },
    {
      png,
      y: Math.round(fb.y - sb.y + 8),
      x0: Math.round(fb.x - sb.x + 6),
      x1: Math.round(fb.x - sb.x + fb.width - 6),
      cssWidth: sb.width,
    },
  );
}
const near = (colours: string[], hex: string) => {
  const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return colours.some((c) => c.split(',').every((v, i) => Math.abs(Number(v) - t[i]) <= 6));
};

for (const [theme, mow1, mow2] of [
  ['light', '#1f5a34', '#1a4d2c'],
  ['dark', '#164426', '#123d22'],
] as const) {
  test(`A13, B148: the sketch field shows the mow stripes of the ${theme} theme (shared pattern resolves)`, async ({
    page,
  }) => {
    await seed(page, 6, ids.slice(0, 4), theme);
    await page.getByTestId('start').click();
    await page.getByRole('link', { name: 'Spiekbrief', exact: true }).click();
    const colours = await fieldColours(page);
    expect(near(colours, mow1), `${theme}: ${colours.join(' ')}`).toBe(true);
    expect(near(colours, mow2), `${theme}: ${colours.join(' ')}`).toBe(true);
  });
}

test('B43 with the real names: the timer and every cheat sheet fit without scrolling (S7, S9 at 4 and 8 children; S10 for 4–8)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const count of [4, 8]) {
    for (const id of ids) {
      const others = longest.filter((x) => x !== id);
      await seed(page, count, [id, others[0], others[1], others[2]]);
      await page.getByTestId('start').click();
      await expect(page.getByTestId('remaining')).toBeVisible();
      expect(await noScroll(page), `S7 ${id} at ${count}`).toBe(true);
      await page.getByRole('link', { name: 'Spiekbrief', exact: true }).click();
      await expect(page.locator('.sheet-body .sketch svg')).toBeVisible();
      expect(await noScroll(page), `S9 ${id} at ${count}`).toBe(true);
    }
  }
  for (const count of [4, 5, 6, 7, 8]) {
    await seed(page, count, ids.slice(0, 4));
    await page.goto(appUrl('production') + '#/');
    await page.getByTestId('start').click();
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Volgende' }).click();
    await page.getByRole('link', { name: 'Spiekbrief partij' }).click();
    await expect(page.locator('.sheet-body')).toHaveAttribute('data-sheet', 'match');
    expect(await noScroll(page), `S10 at ${count}`).toBe(true);
  }
});

for (const theme of ['light', 'dark'] as const) {
  test(`contrast (axe-core) in the ${theme} theme: running line, both run dialogs, S8, load error (K38)`, async ({
    page,
  }) => {
    const axe = async (name: string) => {
      const r = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(r.violations, `${theme} ${name}`).toEqual([]);
    };
    await seed(page, 7, ids.slice(0, 4), theme);
    await page.getByTestId('start').click();
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Volgende' }).click();
    await expect(page.locator('.now-label')).toHaveText('Nu · Partij');
    await axe('S8 (DAARNA not tappable)');
    await page.getByRole('link', { name: /Instellingen/ }).click();
    await page.getByRole('button', { name: 'Stop training' }).click();
    await axe('dialog Training stoppen?');
    await page.getByRole('button', { name: 'Nee, ga door' }).click();
    await page.goto(appUrl('production') + '#/');
    await expect(page.getByTestId('running-line')).toBeVisible();
    await axe('start screen with running line (B151)');
    await page.getByTestId('start').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await axe('dialog Er loopt nog een training');
    // "Kan niet laden" (B105): the catalog chunk does not arrive
    await page.route('**/assets/bootstrap-*.js', (r) => r.abort());
    await page.reload();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('html')).toHaveClass(new RegExp(`theme-${theme}`)); // follows the stored theme
    await axe('Kan niet laden');
  });
}

// ---------- compact for a low visible height (B156, B157; stijl-kalklijn.md §8) ----------
/** Chrome on the S24 leaves 360 x 655 (status bar, address bar, navigation bar). */
const S24_VISIBLE = { width: 360, height: 655 };
/**
 * The app opened via the home-screen icon (W-08, standalone, no address bar): about 360 x 711
 * (stijl-kalklijn.md §12.5, ontwerp §9.0e; measured 711 on the emulator at S24 size). Still compact.
 */
const S24_STANDALONE = { width: 360, height: 711 };
/** B43 is measured at both (B192 point 5, AC-81). */
const B43_VIEWPORTS = [S24_VISIBLE, S24_STANDALONE];

/** Worst case of the device: sound blocked, no vibration, no wake lock (two status lines). */
async function worstDevice(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __allowAudio?: boolean };
    class FakeAudioContext {
      state = 'suspended';
      currentTime = 0;
      destination = {};
      resume() {
        if (w.__allowAudio) this.state = 'running';
        return Promise.resolve();
      }
      createOscillator() {
        return { frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: { value: 0 }, connect() {} };
      }
    }
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
    Object.defineProperty(navigator, 'vibrate', { value: undefined });
    Object.defineProperty(navigator, 'wakeLock', {
      value: { request: async () => Promise.reject(new DOMException('denied', 'NotAllowedError')) },
    });
  });
}

test('B157: the compact sizes apply below 780 px visible height only (timer 108 px at 655, 124 px at 780)', async ({
  page,
}) => {
  await page.setViewportSize(S24_VISIBLE);
  await seed(page, 6, ids.slice(0, 4));
  await page.getByTestId('start').click();
  expect(await page.evaluate(() => matchMedia('(height < 780px)').matches)).toBe(true);
  await expect(page.getByTestId('remaining')).toHaveCSS('font-size', '108px');
  await expect(page.locator('.next-hint')).toBeHidden(); // §8.2: the only text that goes in compact
  await page.setViewportSize(S24_STANDALONE); // W-08: via the icon still compact (B192 point 5)
  expect(await page.evaluate(() => matchMedia('(height < 780px)').matches)).toBe(true);
  await expect(page.getByTestId('remaining')).toHaveCSS('font-size', '108px');
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => matchMedia('(height < 780px)').matches)).toBe(false);
  await expect(page.getByTestId('remaining')).toHaveCSS('font-size', '124px');
  await expect(page.locator('.next-hint')).toBeVisible();
});

for (const viewport of B43_VIEWPORTS) {
  test(`B43, B157 at 360 x ${viewport.height}: S7 and S9 for every exercise at 4 and 8 children, S10 for 4–8, small room and an 11 min block`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.setViewportSize(viewport);
    const check = async (label: string) => expect(await noScroll(page), label).toBe(true);
    for (const count of [4, 8]) {
      for (const id of ids) {
        const others = longest.filter((x) => x !== id);
        await seed(page, count, [id, others[0], others[1], others[2]]);
        await page.getByTestId('start').click();
        await expect(page.getByTestId('remaining')).toBeVisible();
        await check(`S7 ${id} at ${count}`);
        await page.getByRole('link', { name: 'Spiekbrief', exact: true }).click();
        await expect(page.locator('.sheet-body .sketch svg')).toBeVisible();
        await check(`S9 ${id} at ${count}`);
      }
    }
    // §8.3: a small room (W5 + W7) and an 11 min block (since W-05 without W4) on the sheet of the longest name
    for (const [label, opts] of [
      ['small room', { room: { length: 10, width: 10 } }],
      ['small room, 11 min', { room: { length: 10, width: 10 }, block1Seconds: 660 }],
    ] as const) {
      await seed(page, 4, longest.slice(0, 4), 'light', opts);
      await page.getByTestId('start').click();
      await check(`S7 ${label}`);
      await page.getByRole('link', { name: 'Spiekbrief', exact: true }).click();
      await check(`S9 ${label}`);
    }
    for (const [count, room] of [
      [4, undefined],
      [5, undefined],
      [6, undefined],
      [7, undefined],
      [8, undefined],
      [5, { length: 10, width: 10 }],
      [7, { length: 10, width: 10 }],
    ] as const) {
      await seed(page, count, ids.slice(0, 4), 'light', { room });
      await page.getByTestId('start').click();
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Volgende' }).click();
      await page.getByRole('link', { name: 'Spiekbrief partij' }).click();
      await expect(page.locator('.sheet-body')).toHaveAttribute('data-sheet', 'match');
      await check(`S10 at ${count}${room ? ' small room' : ''}`);
    }
  });
}

for (const viewport of [...B43_VIEWPORTS, { width: 360, height: 780 }]) {
  test(`B128 point 6, B154, B157 at 360 x ${viewport.height}: worst case on S7; Volgende stays put, nothing scrolls`, async ({
    page,
  }) => {
    await worstDevice(page);
    await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
    await page.setViewportSize(viewport);
    await seed(page, 6, longest.slice(0, 4));
    await page.getByTestId('start').click();
    const blocked = page.getByRole('button', { name: 'Geluid geblokkeerd · tik hier' });
    await page.clock.runFor(10 * MIN + 500); // the end of block 1 tries to beep: the sound is blocked
    await expect(blocked).toBeVisible();
    await expect(page.locator('.status-line-2')).toHaveText('scherm kan uitgaan');
    const next = page.getByRole('button', { name: 'Volgende' });
    const before = (await next.boundingBox())!;
    // §8.3: the top of "Volgende" is at visible height − 164 (compact) or − 170 (normal)
    expect(before.y).toBeCloseTo(viewport.height - (viewport.height < 780 ? 164 : 170), 0);
    expect(await noScroll(page)).toBe(true);
    await next.click();
    await expect(page.getByRole('button', { name: 'Ongedaan maken' })).toBeVisible();
    expect(await next.boundingBox()).toEqual(before);
    expect(await noScroll(page)).toBe(true);
    await page.clock.runFor(5_500);
    await expect(blocked).toBeVisible();
    expect(await next.boundingBox()).toEqual(before);
  });
}

// The layout tests above measure text in system-ui. On the S24 that is Roboto; in CI (Linux) the workflow
// makes Roboto the system font. This guard fails if Chrome would measure with another font there.
test('CI guard: on Linux, Chrome renders system-ui as Roboto (the S24 font)', async ({ page }) => {
  test.skip(process.platform !== 'linux', 'only the CI runner; macOS uses its own system font');
  await page.goto(appUrl('production'));
  const widths = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    const w = (f: string) => {
      ctx.font = `16px ${f}`;
      return ctx.measureText('Gaat de bal uit, dan dribbel of pass je hem weer in.').width;
    };
    return { system: w('system-ui'), roboto: w('Roboto'), fallback: w('monospace') };
  });
  expect(widths.roboto).not.toBeCloseTo(widths.fallback, 0); // Roboto is really installed
  expect(widths.system).toBeCloseTo(widths.roboto, 0);
});

for (const viewport of B43_VIEWPORTS) {
  test(`B43, B157 at 360 x ${viewport.height} with 1 block (only the match) and 6 blocks: timer and sheets fit, Volgende at height − 164`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    for (const blocks of [[], longest.slice(0, 5)]) {
      await seed(page, 8, blocks);
      await page.getByTestId('start').click();
      await expect(page.getByTestId('remaining')).toBeVisible();
      await expect(page.locator('.ux-progress-wrap')).toContainText(`Onderdeel 1 van ${blocks.length + 1}`);
      expect(await noScroll(page), `S7/S8 with ${blocks.length + 1} blocks`).toBe(true);
      const next = (await page.getByRole('button', { name: 'Volgende' }).boundingBox())!;
      expect(next.y).toBeCloseTo(viewport.height - 164, 0);
      await page.getByRole('link', { name: /^Spiekbrief/ }).click();
      expect(await noScroll(page), `first sheet with ${blocks.length + 1} blocks`).toBe(true);
    }
  });
}
