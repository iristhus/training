// Step 8: execution mode S6–S12 against the production build with CSP, with Playwright's fake clock.
// Sound and vibration are recorded by stubs (the real signal is tested on the emulator and the S24).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PREFIX = 'o7:/training/';
const MIN = 60_000;
const T0 = new Date('2026-12-15T18:00:00');

/** A known training: Alfa, Echo (source 15 min, FR-11), Charlie; standard distribution. */
function training(childCount: number) {
  const seg = (s: number) => ({ durationSeconds: s });
  return {
    schemaVersion: 1,
    childCount,
    createdAt: '2026-12-14 18:40',
    segments: {
      block1: { durationSeconds: 600, exerciseId: 'fx-alfa' },
      changeover1: seg(120),
      block2: { durationSeconds: 600, exerciseId: 'fx-echo' },
      drinkBreak: seg(300),
      changeover2: seg(120),
      block3: { durationSeconds: 600, exerciseId: 'fx-charlie' },
      changeover3: seg(120),
      match: seg(900),
      closing: seg(240),
    },
  };
}

/** Records signal calls; the page can be made hidden with setHidden(true). */
async function stubDevice(page: Page, worst = false) {
  await page.addInitScript((worstCase) => {
    const w = window as unknown as { __beeps: number; __vibrations: number; __hidden: boolean };
    w.__beeps = 0;
    w.__vibrations = 0;
    w.__hidden = false;
    class FakeAudioContext {
      state = worstCase ? 'suspended' : 'running';
      currentTime = 0;
      destination = {};
      resume() {
        return Promise.resolve();
      }
      createOscillator() {
        return {
          frequency: { value: 0 },
          connect() {},
          start() {
            w.__beeps += 0.5;
          },
          stop() {},
        };
      }
      createGain() {
        return { gain: { value: 0 }, connect() {} };
      }
    }
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
    if (worstCase) Object.defineProperty(navigator, 'vibrate', { value: undefined });
    else
      navigator.vibrate = () => {
        w.__vibrations += 1;
        return true;
      };
    Object.defineProperty(document, 'visibilityState', { get: () => (w.__hidden ? 'hidden' : 'visible') });
    // Wake lock stub: counts requests; Chrome releases the lock itself when the page is hidden.
    const wl = { requests: 0, held: false, release: () => {} };
    (w as unknown as { __wl: typeof wl }).__wl = wl;
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          wl.requests += 1;
          if (worstCase) throw new DOMException('denied', 'NotAllowedError');
          wl.held = true;
          const listeners: (() => void)[] = [];
          const sentinel = {
            released: false,
            addEventListener: (_: string, fn: () => void) => listeners.push(fn),
            release: async () => {
              if (sentinel.released) return;
              sentinel.released = true;
              wl.held = false;
              listeners.forEach((fn) => fn());
            },
          };
          wl.release = () => void sentinel.release();
          return sentinel;
        },
      },
    });
  }, worst);
}
const wakeLock = (page: Page) =>
  page.evaluate(() => {
    const wl = (window as unknown as { __wl: { requests: number; held: boolean } }).__wl;
    return { requests: wl.requests, held: wl.held };
  });
const signals = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __beeps: number; __vibrations: number };
    return { beeps: w.__beeps, vibrations: w.__vibrations };
  });
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => {
    (window as unknown as { __hidden: boolean }).__hidden = h;
    if (h) (window as unknown as { __wl: { release: () => void } }).__wl.release();
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function setup(
  page: Page,
  opts: { count?: number; theme?: 'light' | 'dark'; sound?: boolean; vibration?: boolean; worst?: boolean } = {},
) {
  await stubDevice(page, opts.worst);
  await page.clock.install({ time: T0 });
  await page.goto(appUrl());
  await page.evaluate(
    ({ p, t, s }) => {
      localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
      localStorage.setItem(`${p}:settings`, JSON.stringify(s));
    },
    {
      p: PREFIX,
      t: training(opts.count ?? 6),
      s: {
        schemaVersion: 1,
        room: { length: 34, width: 25 },
        theme: opts.theme ?? 'light',
        sound: opts.sound ?? true,
        vibration: opts.vibration ?? true,
      },
    },
  );
  await page.reload();
}
async function startRun(page: Page) {
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/#\/uitvoeren$/);
}
const remaining = (page: Page) => page.getByTestId('remaining');
const nowLabel = (page: Page) => page.locator('.now-label');

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => {
    throw new Error(`browser dialog (AC-40): ${d.message()}`);
  });
  await trackCspViolations(page);
});

test('AC-33: counts down, automatically on with a signal, pause/resume, "Volgende" with 5 s undo', async ({ page }) => {
  const done = watchConsole(page);
  await setup(page);
  await startRun(page);
  await expect(nowLabel(page)).toHaveText('NU · BLOK 1');
  await expect(remaining(page)).toHaveText('10:00');
  await expect(page.getByTestId('next')).toHaveText('Ombouwen · 2:00');
  await page.clock.runFor(3 * MIN);
  await expect(remaining(page)).toHaveText('07:00');

  await page.getByRole('button', { name: '❚❚ Pauze' }).click();
  await page.clock.runFor(2 * MIN);
  await expect(remaining(page)).toHaveText('07:00');
  await expect(page.locator('.now-sub')).toHaveText('van 10:00 · gepauzeerd');
  await page.getByRole('button', { name: '▶ Hervat' }).click();
  await page.clock.runFor(7 * MIN + 500);
  await expect(nowLabel(page)).toHaveText('NU · OMBOUWEN'); // B47
  expect(await signals(page)).toEqual({ beeps: 1, vibrations: 1 }); // B44

  await page.getByRole('button', { name: 'Volgende ▸▸' }).click(); // K10
  await expect(nowLabel(page)).toHaveText('NU · BLOK 2');
  expect(await signals(page)).toEqual({ beeps: 1, vibrations: 1 }); // no signal on a tap
  await page.getByRole('button', { name: 'Ongedaan maken' }).click();
  await expect(nowLabel(page)).toHaveText('NU · OMBOUWEN');
  await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await page.clock.runFor(5_500);
  await expect(page.getByRole('button', { name: 'Ongedaan maken' })).toHaveCount(0);
  await expectNoCspViolations(page);
  done();
});

test('AC-04, AC-33, B75: the match is one block of 15:00, no signal at 7:30, a signal at the end', async ({ page }) => {
  await setup(page, { count: 5 });
  await startRun(page);
  await page.clock.runFor(39 * MIN + 500); // to the changeover before the match
  await page.clock.runFor(2 * MIN);
  await expect(nowLabel(page)).toHaveText('NU · PARTIJ');
  await expect(page.locator('.now-name')).toHaveText('3 tegen 2');
  await expect(remaining(page)).toHaveText('15:00');
  const before = await signals(page);
  await page.clock.runFor(7 * MIN + 31_000);
  await expect(remaining(page)).toHaveText('07:29');
  expect(await signals(page)).toEqual(before);
  await page.clock.runFor(7 * MIN + 29_000);
  await expect(nowLabel(page)).toHaveText('NU · AFSLUITING');
  expect((await signals(page)).vibrations).toBe(before.vibrations + 1);
  await expect(page.locator('.now-sub')).toHaveText('van 4:00 · daarna klaar');
  await expect(page.getByTestId('next')).toHaveText('Training klaar');
});

test('B44: only the channel that is on; B63: nothing while hidden, nothing replayed afterwards', async ({ page }) => {
  await setup(page, { sound: false, vibration: true });
  await startRun(page);
  await page.clock.runFor(10 * MIN + 500);
  expect(await signals(page)).toEqual({ beeps: 0, vibrations: 1 });
  await expect(page.getByTestId('status')).toContainText('🔔 geluid uit · 📳 trillen aan');

  await setHidden(page, true);
  await page.clock.runFor(15 * MIN); // changeover, block 2 and part of the drink break end while hidden
  await setHidden(page, false);
  await page.clock.runFor(1_000);
  await expect(nowLabel(page)).toHaveText('NU · DRINKPAUZE'); // correct stand on return (B57)
  expect(await signals(page)).toEqual({ beeps: 0, vibrations: 1 }); // not replayed (B63)
});

test('AC-42, B57: reload during the run → S12 with Doorgaan and Stoppen', async ({ page }) => {
  await setup(page);
  await startRun(page);
  await page.clock.runFor(13 * MIN);
  await page.reload();
  await expect(page).toHaveURL(/#\/doorgaan$/);
  await expect(page.getByRole('heading', { name: 'Doorgaan waar je was?' })).toBeVisible();
  await expect(page.locator('.continue-body')).toContainText('Training van ma 14-12 · 6 kinderen');
  await expect(page.locator('.continue-body')).toContainText('Nu: Blok 2 · Testvorm Echo (bron 15 min)');
  await expect(remaining(page)).toHaveText('09:00');
  await expect(page.locator('.continue-body')).toContainText('De timer is doorgelopen.');
  await page.getByRole('button', { name: '▶ Doorgaan' }).click();
  await expect(nowLabel(page)).toHaveText('NU · BLOK 2');

  await page.reload();
  await page.getByRole('button', { name: 'Stoppen, naar het startscherm' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByText('Laatst gemaakte training', { exact: true })).toBeVisible(); // B71
  await page.reload();
  await expect(page).toHaveURL(/#\/$/);
});

test('B100: opened after the training is over by the clock → no S12, start screen', async ({ page }) => {
  await setup(page);
  await startRun(page);
  await page.clock.runFor(MIN);
  await page.evaluate(() => ((window as unknown as { __hidden: boolean }).__hidden = true));
  await page.clock.runFor(70 * MIN);
  await page.reload();
  await expect(page).toHaveURL(/#\/$/);
  expect(await page.evaluate((p) => localStorage.getItem(`${p}:active`), PREFIX)).toBeNull();
});

test('B100, B105: the training ends while the app is hidden → silently to the start screen, no signal', async ({
  page,
}) => {
  await setup(page);
  await startRun(page);
  await page.clock.runFor(59 * MIN);
  const before = await signals(page);
  await setHidden(page, true);
  await page.clock.runFor(2 * MIN);
  await setHidden(page, false);
  await page.clock.runFor(500);
  await expect(page).toHaveURL(/#\/$/);
  expect(await signals(page)).toEqual(before);
});

test('AC-42, B83, B93: number changed to 7 on the field; after finishing the training is for 6 again', async ({
  page,
}) => {
  await setup(page, { count: 6 });
  await startRun(page);
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await expect(page.getByText('Kinderen vandaag: 6')).toBeVisible();
  await page.getByRole('link', { name: 'Wijzig' }).click();
  await page.getByRole('button', { name: '7', exact: true }).click();
  await expect(page.locator('.ux-body')).toContainText(
    'Gemaakt voor 6. Alleen vandaag 7; je training blijft voor 6 onthouden.',
  );
  await expect(page.locator('.ux-body')).toContainText('Partij wordt 4 tegen 3 op 30 x 15 m.');
  await expect(page.locator('.ux-body')).toContainText('Tip: laat halverwege 1 speler van team wisselen.');
  await page.getByRole('button', { name: 'Klaar' }).click();
  await page.clock.runFor(41 * MIN + 500);
  await expect(page.locator('.now-name')).toHaveText('4 tegen 3'); // the match follows 7 (B83)
  await page.clock.runFor(19 * MIN);
  await expect(page).toHaveURL(/#\/klaar$/);
  await expect(page.locator('.done-body')).toContainText('Training van ma 14-12 · vandaag 7 kinderen');
  await expect(page.locator('.done-body')).toContainText('Gepland 60:00');
  await expect(page.locator('.done-body')).toContainText(
    'Deze training blijft op je telefoon staan, voor 6 kinderen, tot je een nieuwe maakt.',
  );
  await page.getByRole('button', { name: 'Naar het startscherm' }).click();
  await expect(page.locator('.card-last')).toContainText('Gemaakt op ma 14-12 · 6 kinderen');
  await expect(page.locator('.card-last')).not.toContainText('vandaag');
  await page.reload();
  await expect(page.locator('.card-last')).toContainText('Gemaakt op ma 14-12 · 6 kinderen');
});

test('S11b: skipped segments are counted (K13); "Volgende" on the closing can be undone', async ({ page }) => {
  await setup(page);
  await startRun(page);
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await expect(page).toHaveURL(/#\/klaar$/);
  await expect(page.locator('.done-body')).toContainText('Gepland 60:00 · 9 onderdelen overgeslagen');
  await page.getByRole('button', { name: 'Ongedaan maken' }).click();
  await expect(nowLabel(page)).toHaveText('NU · AFSLUITING');
});

test('B105: "Er loopt nog een training" at "▶ Start" in an old tab; "Nee" continues, "Ja" restarts', async ({
  page,
  context,
}) => {
  await setup(page);
  const old = await context.newPage(); // an old tab, still on the start screen
  await old.goto(appUrl() + '#/');
  await expect(old.getByTestId('start')).toBeVisible();
  await startRun(page);
  await page.clock.runFor(3 * MIN);

  await old.getByTestId('start').click();
  const dialog = old.getByRole('dialog');
  await expect(dialog).toContainText('Er loopt nog een training');
  await expect(dialog).toContainText('Training van ma 14-12 · 6 kinderen');
  await expect(dialog).toContainText(/Nu: Blok 1 · Testvorm Alfa · nog 0\d:\d\d/);
  await expect(dialog).toContainText('Start je opnieuw, dan stopt deze training. Dat kun je niet ongedaan maken.');
  await old.getByRole('button', { name: 'Nee, ga door met deze training' }).click();
  await expect(old).toHaveURL(/#\/uitvoeren$/);
  await expect(old.getByTestId('remaining')).not.toHaveText('10:00'); // the running one, not a new one

  await old.evaluate(() => (location.hash = '#/')); // back to the start screen, without reloading
  await old.getByTestId('start').click();
  await old.getByRole('button', { name: 'Ja, stop en start opnieuw' }).click();
  await expect(old.getByTestId('remaining')).toHaveText('10:00');
});

test('AC-34, FR-20: the cheat sheet per type of segment', async ({ page }) => {
  await setup(page, { count: 5 });
  await startRun(page);
  const sheet = page.locator('.sheet-body');
  const open = () => page.getByRole('link', { name: /^Spiekbrief/ }).click();
  const back = () => page.getByRole('link', { name: 'Terug naar timer' }).click();

  await open(); // S9 block 1
  await expect(sheet).toHaveAttribute('data-sheet', 'exercise');
  await expect(sheet.locator('.sheet-name')).toHaveText('Testvorm Alfa');
  await expect(sheet.locator('.sketch svg')).toBeVisible();
  await expect(sheet.locator('.explanation li')).toHaveCount(2);
  await expect(sheet).toContainText('Materiaal: 8 ballen · 6 hoedjes');
  await expect(sheet).toContainText('Duur: 10 min (bron: 10 min) · 4–8 kinderen');
  await expect(sheet.getByRole('link', { name: 'Bron: KNVB Rinus ↗' })).toHaveAttribute('rel', 'noopener noreferrer');
  await back();

  await page.clock.runFor(10 * MIN + 500);
  await open(); // S11a changeover → set up block 2
  await expect(sheet).toHaveAttribute('data-sheet', 'changeover');
  await expect(sheet).toContainText('Zet klaar voor blok 2:');
  await expect(sheet).toContainText('Testvorm Echo (bron 15 min)');
  await expect(sheet.locator('.sketch svg')).toBeVisible();
  await expect(sheet).toContainText('Materiaal:');
  await back();

  await page.clock.runFor(2 * MIN);
  await open(); // S9b: source longer than planned (FR-11, AC-28)
  await expect(sheet).toContainText('Duur: 10 min gepland. De bron noemt 15 min; dit blok is korter gepland.');
  await back();

  await page.clock.runFor(10 * MIN);
  await open(); // drink break: name and duration (B53)
  await expect(sheet).toHaveAttribute('data-sheet', 'simple');
  await expect(sheet).toContainText('Drinkpauze · 5:00');
  await expect(sheet).toContainText('Daarna: Ombouwen · 2:00');
  await back();

  await page.clock.runFor(17 * MIN);
  await page.clock.runFor(2 * MIN);
  await open(); // S10 match, 5 children
  await expect(sheet).toHaveAttribute('data-sheet', 'match');
  await expect(page.locator('.uhead h1')).toHaveText('Partij · 15 min');
  await expect(sheet).toContainText('5 kinderen: 3 tegen 2 · veld 30 x 15 m');
  await expect(page.getByTestId('swap-tip')).toHaveText('Tip: laat halverwege 1 speler van team wisselen.'); // AC-21
  await expect(sheet.locator('tbody tr')).toHaveCount(5);
  await expect(sheet.locator('tr.today')).toContainText('5 ◀');
  await expect(sheet).toContainText('Let op: de bron raadt korte potjes van ca. 3 min aan, met steeds nieuwe teams.'); // AC-23
  await expect(sheet).toContainText('Materiaal: 4 ballen · 2 mini-doeltjes · 6 hesjes · 10 hoedjes');
  await expect(sheet.getByRole('link', { name: 'Bron: KNVB Rinus ↗' })).toBeVisible();
  // B43: in one glance, without scrolling
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
});

test('AC-21, AC-22: swap tip on the match sheet at 7, not at 6', async ({ page }) => {
  for (const [n, tip] of [
    [7, true],
    [6, false],
  ] as const) {
    await setup(page, { count: n });
    await startRun(page);
    await page.clock.runFor(41 * MIN + 500);
    await page.getByRole('link', { name: 'Spiekbrief partij' }).click();
    await expect(page.getByTestId('swap-tip')).toHaveCount(tip ? 1 : 0);
    await page.getByRole('link', { name: 'Terug naar timer' }).click();
    await page.getByRole('link', { name: /Instellingen/ }).click();
    await page.getByRole('button', { name: 'Stop training' }).click();
    await page.getByRole('button', { name: 'Ja, stop training' }).click();
    await expect(page).toHaveURL(/#\/$/);
  }
});

test('AC-36, K20: controls >= 56 px, main buttons 72 px in S6–S12', async ({ page }) => {
  await setup(page);
  const check = async (name: string, mainNames: string[]) => {
    const r = await page.$$eval('.ux-screen button, .ux-screen a', (els) =>
      els.map((e) => ({
        t: (e as HTMLElement).innerText.trim(),
        w: e.getBoundingClientRect().width,
        h: e.getBoundingClientRect().height,
      })),
    );
    for (const x of r.filter((x) => x.w > 0)) {
      expect(Math.min(x.w, x.h), `${name}: ${x.t}`).toBeGreaterThanOrEqual(56);
      if (mainNames.includes(x.t)) expect(x.h, `${name}: ${x.t}`).toBeGreaterThanOrEqual(72);
    }
  };
  await page.getByRole('link', { name: 'Aantal' }).click();
  await check('S6', ['Klaar']);
  await page.getByRole('button', { name: 'Klaar' }).click();
  await startRun(page);
  await check('S7', ['❚❚ Pauze', 'Volgende ▸▸', 'Spiekbrief']);
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  await check('S9', []);
  await page.getByRole('link', { name: 'Terug naar timer' }).click();
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await check('S7c', ['Stop training']);
  await page.reload();
  await check('S12', ['▶ Doorgaan']);
  await page.getByRole('button', { name: '▶ Doorgaan' }).click();
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await check('S11b', ['Naar het startscherm']);
});

test('AC-36, B86: contrast in both themes (axe-core); preparation stays light', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    await setup(page, { theme, count: 5 });
    const axe = async (name: string) => {
      const r = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(r.violations, `${theme} ${name}`).toEqual([]);
    };
    expect(await page.locator('.app').getAttribute('data-theme')).toBe('light'); // S2 always light
    await startRun(page);
    expect(await page.locator('.app').getAttribute('data-theme')).toBe(theme);
    await axe('S7');
    await page.getByRole('link', { name: 'Spiekbrief' }).click();
    await axe('S9');
    await page.getByRole('link', { name: 'Terug naar timer' }).click();
    await page.getByRole('link', { name: /Instellingen/ }).click();
    await axe('S7c');
    await page.getByRole('link', { name: 'Wijzig' }).click();
    await axe('S6');
    await page.getByRole('button', { name: 'Klaar' }).click();
    await page.clock.runFor(41 * MIN + 500);
    await page.getByRole('link', { name: 'Spiekbrief partij' }).click();
    await axe('S10');
    await page.reload();
    await axe('S12');
    await page.getByRole('button', { name: '▶ Doorgaan' }).click();
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
    await axe('S11b');
    await page.getByRole('button', { name: 'Naar het startscherm' }).click();
  }
});

test('AC-43: the execution scenario sends only GET for fixed files', async ({ page }) => {
  const requests: { method: string; url: string; body: string | null }[] = [];
  page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), body: r.postData() }));
  await setup(page, { count: 7 });
  await startRun(page);
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await page.getByRole('button', { name: 'Donker' }).click();
  await page.getByRole('link', { name: 'Wijzig' }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await page.clock.runFor(12 * MIN);
  await page.reload();
  await page.getByRole('button', { name: '▶ Doorgaan' }).click();
  const origin = new URL(appUrl()).origin;
  for (const r of requests) {
    expect(r.method, r.url).toBe('GET');
    expect(r.body, r.url).toBeNull();
    const u = new URL(r.url);
    expect(u.origin, r.url).toBe(origin);
    expect(u.search, r.url).toBe('');
    expect(u.pathname, r.url).toMatch(/^\/training\/(assets\/[\w.-]+\.(js|css))?$/);
  }
  await expectNoCspViolations(page);
});

test('B87: hidden debug line with both parts and their sum (only with ?debug=1)', async ({ page }) => {
  await setup(page);
  await startRun(page);
  await expect(page.getByText(/^debug/)).toHaveCount(0);
  await page.goto(appUrl() + '#/?debug=1');
  await page.reload();
  await page.getByRole('button', { name: 'Stoppen, naar het startscherm' }).click();
  await startRun(page);
  await expect(page.getByText(/^debug · laden \d+ ms · tik→timer \d+ ms · som \d+ ms/)).toBeVisible();
});

test('NFR-08, AC-37 (browser side): wake lock held from Start, again after hidden → visible and after undo; released on stop and finish', async ({
  page,
}) => {
  await setup(page);
  await startRun(page);
  await page.clock.runFor(500);
  expect(await wakeLock(page)).toEqual({ requests: 1, held: true });
  await expect(page.getByTestId('status')).toContainText('scherm blijft aan');
  await setHidden(page, true);
  expect((await wakeLock(page)).held).toBe(false);
  await setHidden(page, false);
  await page.clock.runFor(500);
  expect(await wakeLock(page)).toEqual({ requests: 2, held: true });
  await page.getByRole('button', { name: '❚❚ Pauze' }).click(); // also held while paused (§5.1)
  expect((await wakeLock(page)).held).toBe(true);
  await page.getByRole('button', { name: '▶ Hervat' }).click();
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await expect(page).toHaveURL(/#\/klaar$/);
  expect((await wakeLock(page)).held).toBe(false); // released on finish
  await page.getByRole('button', { name: 'Ongedaan maken' }).click();
  await expect(nowLabel(page)).toHaveText('NU · AFSLUITING');
  expect((await wakeLock(page)).held).toBe(true); // held again after undo
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await page.getByRole('button', { name: 'Stop training' }).click();
  await page.getByRole('button', { name: 'Ja, stop training' }).click();
  expect((await wakeLock(page)).held).toBe(false); // released on stop
  await page.reload();
  await expect(page).toHaveURL(/#\/$/);
});

test('B83: number for today chosen before the start; S2b check and match follow it; a new proposal clears it', async ({
  page,
}) => {
  await setup(page, { count: 6 });
  await page.getByRole('link', { name: 'Aantal' }).click();
  await page.getByRole('button', { name: '7', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await expect(page.locator('.card-last')).toContainText('Gemaakt op ma 14-12 · 6 kinderen · vandaag 7');
  await expect(page.locator('.card-last')).toContainText('Partij 4 tegen 3');
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Maak voorstel' }).click();
  await page.getByRole('button', { name: 'Ja, maak nieuw voorstel' }).click();
  await page.getByTestId('start').click();
  await expect(page.locator('.now-label')).toBeVisible();
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await expect(page.getByText('Kinderen vandaag: 5')).toBeVisible(); // not the stale 7
});

test('B81, B93, AC-34: a pole that is only a marker shows as "hoedje" on the cheat sheet', async ({ page }) => {
  await setup(page);
  await page.evaluate((p) => {
    const t = JSON.parse(localStorage.getItem(`${p}:lastTraining`)!);
    t.segments.block1.exerciseId = 'fx-hotel';
    localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
  }, PREFIX);
  await page.reload();
  await startRun(page);
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  await expect(page.locator('.sheet-body')).toContainText('Materiaal: 6 ballen · 4 hoedjes');
  const materials = page.locator('.sheet-body p', { hasText: 'Materiaal:' });
  await expect(materials).toHaveText('Materiaal: 6 ballen · 4 hoedjes');
});

test('S10 with 8 children: W7 on the match sheet, still in one glance (B43, FR-14)', async ({ page }) => {
  await setup(page, { count: 8 });
  await startRun(page);
  await page.clock.runFor(41 * MIN + 500);
  await page.getByRole('link', { name: 'Spiekbrief partij' }).click();
  await expect(page.locator('.sheet-body')).toContainText('⚠ Veld 40 x 20 m past niet in 25 x 34 m');
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
});

test('AC-35, AC-40: no input fields and no English default texts in S6–S12', async ({ page }) => {
  await setup(page, { count: 5 });
  const scan = async (name: string) => {
    expect(await page.locator('input, textarea, select, [contenteditable="true"]').count(), name).toBe(0);
    expect(await page.locator('body').innerText(), name).not.toMatch(
      /\b(the|and|loading|error|cancel|submit|settings|back|pause|next|undefined|null|NaN)\b/i,
    );
  };
  await page.getByRole('link', { name: 'Aantal' }).click();
  await scan('S6');
  await page.getByRole('button', { name: 'Klaar' }).click();
  await startRun(page);
  await scan('S7');
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  await scan('S9');
  await page.getByRole('link', { name: 'Terug naar timer' }).click();
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await scan('S7c');
  await page.clock.runFor(41 * MIN + 500);
  await page.goto(appUrl() + '#/uitvoeren/spiekbrief');
  await scan('S10');
  await page.reload();
  await scan('S12');
  await page.getByRole('button', { name: '▶ Doorgaan' }).click();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await scan('S11b');
});

test('B120: the number for today survives a reload before the start, not another day, and is cleared by start, finish and stop', async ({
  page,
}) => {
  await setup(page, { count: 6 });
  const key = () => page.evaluate((p) => localStorage.getItem(`${p}:countToday`), PREFIX);
  await page.getByRole('link', { name: 'Aantal' }).click();
  await page.getByRole('button', { name: '7', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  expect(JSON.parse((await key())!)).toEqual({ schemaVersion: 1, count: 7, date: '2026-12-15' });
  await page.reload();
  await expect(page.locator('.card-last')).toContainText('6 kinderen · vandaag 7'); // reload before the start

  await startRun(page); // the number moves into the run
  expect(await key()).toBeNull();
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await expect(page.getByText('Kinderen vandaag: 7')).toBeVisible();
  await page.getByRole('button', { name: 'Stop training' }).click();
  await page.getByRole('button', { name: 'Ja, stop training' }).click();
  await expect(page.locator('.card-last')).not.toContainText('vandaag'); // after stopping: 6 again

  // chosen again, then finished: cleared too
  await page.getByRole('link', { name: 'Aantal' }).click();
  await page.getByRole('button', { name: '8', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await startRun(page);
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Volgende ▸▸' }).click();
  await page.getByRole('button', { name: 'Naar het startscherm' }).click();
  expect(await key()).toBeNull();
  await expect(page.locator('.card-last')).not.toContainText('vandaag');

  // another day: chosen today, opened tomorrow → gone
  await page.getByRole('link', { name: 'Aantal' }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await page.clock.setSystemTime(new Date('2026-12-16T09:00:00'));
  await page.reload();
  await expect(page.locator('.card-last')).not.toContainText('vandaag');
  expect(await key()).toBeNull();
});

test('B128 point 7: the stop dialog follows the theme; axe-core on the open dialog in both themes', async ({
  page,
}) => {
  for (const theme of ['light', 'dark'] as const) {
    await setup(page, { theme });
    await startRun(page);
    await page.getByRole('link', { name: /Instellingen/ }).click();
    await page.getByRole('button', { name: 'Stop training' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Training stoppen?');
    await expect(dialog).toContainText('Dat kun je niet ongedaan maken. Je training blijft op het startscherm staan.');
    const colours = await dialog.locator('.dialog').evaluate((el) => {
      const c = getComputedStyle(el);
      return { fg: c.color, bg: c.backgroundColor };
    });
    expect(colours.fg, theme).not.toBe(colours.bg);
    const r = await new AxeBuilder({ page }).include('[role="dialog"]').withRules(['color-contrast']).analyze();
    expect(r.violations, `${theme} stop dialog`).toEqual([]);
    await page.getByRole('button', { name: 'Ja, stop training' }).click();
  }
});

test('B128 points 1, 2, 4, 6: worst case on the timer: two status lines, sound blocked, long name in DAARNA; Volgende does not move, no scrolling', async ({
  page,
}) => {
  await setup(page, { worst: true });
  await page.evaluate((p) => {
    const t = JSON.parse(localStorage.getItem(`${p}:lastTraining`)!);
    t.segments.block2.exerciseId = 'fx-hotel'; // longest name in the fixture
    localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
  }, PREFIX);
  await page.reload();
  await startRun(page);
  await page.clock.runFor(10 * MIN + 500); // changeover; DAARNA = block 2 with the long name
  const status = page.getByTestId('status');
  await expect(status.locator('.status-line-1')).toHaveText('🔔 geluid aan · 📳 trillen werkt niet');
  await expect(status.locator('.status-line-2')).toHaveText('⚠ scherm kan uitgaan');
  await expect(status.locator('.status-line-2')).toHaveClass(/status-warn/);
  await expect(status).not.toContainText('trillen aan');
  await expect(page.getByRole('button', { name: '⚠ Geluid geblokkeerd · tik hier' })).toBeVisible();
  await expect(page.getByTestId('next')).toHaveText('Blok 2 · Testvorm Hotel (pion als markering) · 10:00');
  const nextButton = page.getByRole('button', { name: 'Volgende ▸▸' });
  const before = await nextButton.boundingBox();
  await nextButton.click();
  await expect(page.getByRole('button', { name: 'Ongedaan maken' })).toBeVisible();
  const after = await page.getByRole('button', { name: 'Volgende ▸▸' }).boundingBox();
  expect(after).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
});

test('B128 point 4: DAARNA before the match shows the setup of today', async ({ page }) => {
  await setup(page, { count: 5 });
  await startRun(page);
  await page.clock.runFor(39 * MIN + 500);
  await expect(page.getByTestId('next')).toHaveText('Partij · 3 tegen 2 · 15:00');
});

test('B128 points 12, 13: S11a before the match with setup and field; closing sheet with "Daarna: Training klaar"', async ({
  page,
}) => {
  await setup(page, { count: 5 });
  await startRun(page);
  await page.clock.runFor(39 * MIN + 500);
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  const sheet = page.locator('.sheet-body');
  await expect(sheet).toContainText('Zet klaar voor de partij:');
  await expect(sheet).toContainText('5 kinderen: 3 tegen 2 · veld 30 x 15 m');
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  await page.getByRole('link', { name: 'Terug naar timer' }).click();
  await page.clock.runFor(17 * MIN);
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  await expect(sheet).toContainText('Afsluiting · 4:00');
  await expect(sheet).toContainText('Daarna: Training klaar');
});

test('B128 points 8, 10, 14: texts in S6, the legend and S12 while paused', async ({ page }) => {
  await setup(page, { count: 6 });
  await page.getByRole('link', { name: 'Aantal' }).click();
  await expect(page.locator('.ux-body')).toContainText('Gemaakt voor 6 kinderen.');
  await page.getByRole('button', { name: 'Klaar' }).click();
  await startRun(page);
  await page.getByRole('link', { name: 'Spiekbrief' }).click();
  const legend = page.locator('.legend');
  await expect(legend).toContainText('lopen'); // the fixture sketch has a 'run' line
  await expect(legend).not.toContainText('┄');
  await expect(legend.locator('svg path.run')).toHaveCount(1);
  await page.getByRole('link', { name: 'Terug naar timer' }).click();
  await page.getByRole('button', { name: '❚❚ Pauze' }).click();
  await page.reload();
  await expect(page.locator('.continue-body')).toContainText('De timer is gepauzeerd.');
});

test('B134 (V8-1): back button during the timer → start screen shows "Er loopt een training" → back to the timer with the right stand', async ({
  page,
}) => {
  await setup(page);
  await expect(page.getByTestId('running-line')).toHaveCount(0); // nothing running yet
  await startRun(page);
  await page.clock.runFor(3 * MIN);
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  const line = page.getByTestId('running-line');
  await expect(line).toContainText('Er loopt een training');
  const axe = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  expect(axe.violations).toEqual([]);
  expect(Math.min(...Object.values((await line.getByRole('button').boundingBox())!).slice(2))).toBeGreaterThanOrEqual(
    44,
  );
  await page.clock.runFor(MIN); // the training keeps running meanwhile
  await line.getByRole('button', { name: 'Naar de timer' }).click();
  await expect(page).toHaveURL(/#\/uitvoeren$/);
  await expect(page.locator('.now-label')).toHaveText('NU · BLOK 1');
  await expect(page.getByTestId('remaining')).toHaveText('06:00');
  await expect(page.getByTestId('status')).toContainText('scherm blijft aan');
  // after stopping the line is gone
  await page.getByRole('link', { name: /Instellingen/ }).click();
  await page.getByRole('button', { name: 'Stop training' }).click();
  await page.getByRole('button', { name: 'Ja, stop training' }).click();
  await expect(page.getByTestId('running-line')).toHaveCount(0);
});
