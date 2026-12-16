// W-07 (FR-25, B182–B186; ontwerp v8 K45, A16; stijl §11): the details of an exercise in S3 and S3-T2.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PREFIX = 'o7:/training/';
type FixtureExercise = { id: string; name: string; explanation: string[]; playersMin: number; playersMax: number };
const fixture = JSON.parse(readFileSync(new URL('../fixtures/catalog.json', import.meta.url), 'utf8')) as {
  exercises: FixtureExercise[];
  match: { name: string; explanation: string[] };
};
const byName = (name: string) => fixture.exercises.find((e) => e.name === name)!;
const SEGMENTS = ['block1', 'block2', 'block3', 'match'];

const row = (page: Page, k: string) => page.locator(`[data-segment="${k}"]`);
const toggle = (scope: Locator) => scope.locator('.tgT');
const details = (scope: Locator) => scope.getByTestId('details');
const nameOf = async (page: Page, k: string) =>
  k === 'match' ? fixture.match.name : (await row(page, k).locator('.seg-name').innerText()).split(' · ')[0];
const storage = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));

async function training(page: Page, n = 6, theme: 'light' | 'dark' = 'light') {
  await page.goto(appUrl());
  await page.evaluate(
    ({ p, theme }) =>
      localStorage.setItem(
        `${p}:settings`,
        JSON.stringify({ schemaVersion: 1, room: { length: 30, width: 20 }, theme, sound: false, vibration: true }),
      ),
    { p: PREFIX, theme },
  );
  await page.reload();
  await page.getByRole('button', { name: String(n), exact: true }).click();
  await page.getByRole('button', { name: 'Maak training' }).click();
  await expect(page).toHaveURL(/#\/training$/);
}
async function expectAllClosed(page: Page) {
  await expect(page.getByTestId('details')).toHaveCount(0);
  for (const b of await page.locator('.tgT').all()) await expect(b).toHaveAttribute('aria-expanded', 'false');
}

test.beforeEach(async ({ page }) => {
  await trackCspViolations(page);
});

for (const theme of ['light', 'dark'] as const) {
  test(`AC-67 (${theme}): closed at opening; the round button in the label line; open, close, name and state; the match`, async ({
    page,
  }) => {
    const done = watchConsole(page);
    await training(page, 6, theme);
    await expectAllClosed(page);
    for (const k of SEGMENTS) {
      const r = row(page, k);
      await expect(r.locator('.seg-head .tgT'), k).toHaveCount(1); // on the line of the block label
      await expect(r.locator('.seg-name button, .seg-name[role=button]')).toHaveCount(0); // the name is no button
      await expect(toggle(r)).toHaveAccessibleName(`Uitleg van ${await nameOf(page, k)} tonen`);
    }
    const b2 = row(page, 'block2');
    const name = await nameOf(page, 'block2');
    await toggle(b2).click();
    await expect(details(b2)).toBeVisible();
    await expect(toggle(b2)).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(b2)).toHaveAccessibleName(`Uitleg van ${name} verbergen`);
    await expect(toggle(b2)).toHaveAttribute('aria-controls', (await details(b2).getAttribute('id'))!);
    // open: the circle filled, the arrow up (stijl §11)
    const look = () =>
      toggle(b2).evaluate((b) => ({
        fill: getComputedStyle(b).getPropertyValue('--ic-fill').trim(),
        turned: getComputedStyle(b.querySelector('.ic')!).transform,
      }));
    await expect.poll(async () => (await look()).fill).not.toBe('');
    await expect.poll(async () => (await look()).turned).toMatch(/matrix\(-1, .*-1, 0, 0\)/);
    await toggle(b2).click();
    await expect(details(b2)).toHaveCount(0);
    await expect(toggle(b2)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(b2)).toHaveAccessibleName(`Uitleg van ${name} tonen`);
    expect((await look()).fill).toBe('');
    // the match: setup and field at the training's number of children
    const m = row(page, 'match');
    await toggle(m).click();
    await expect(toggle(m)).toHaveAccessibleName(`Uitleg van ${fixture.match.name} verbergen`);
    await expect(details(m).getByTestId('details-setup')).toHaveText(/^Indeling: 6 kinderen: 3 tegen 3 · veld /);
    await toggle(m).click();
    await expect(toggle(m)).toHaveAccessibleName(`Uitleg van ${fixture.match.name} tonen`);
    await expectNoCspViolations(page);
    done();
  });
}

test('AC-68: the details equal the catalog and the cheat sheet (S9); the match equals S10 at 5 and at 6', async ({
  page,
}) => {
  await training(page, 6);
  const b1 = row(page, 'block1');
  const ex = byName(await nameOf(page, 'block1'));
  await toggle(b1).click();
  const lines = await details(b1).locator('.explanation li').allInnerTexts();
  expect(lines).toEqual(ex.explanation);
  await expect(details(b1).getByTestId('details-players')).toHaveText(`Kinderen: ${ex.playersMin}–${ex.playersMax}`);
  await expect(details(b1).locator('.sketch svg')).toBeVisible();
  const material = await details(b1).locator('p', { hasText: 'Materiaal:' }).innerText();
  // S3-T2: same sentences as the catalog for every card
  await b1.getByRole('link', { name: 'Vervang' }).click();
  for (const card of await page.locator('.cand').all()) {
    await toggle(card).click();
    const e = byName(await card.locator('.cand-name').innerText());
    expect(await details(card).locator('.explanation li').allInnerTexts()).toEqual(e.explanation);
  }
  await page.getByRole('link', { name: 'Terug naar training' }).click();
  // the cheat sheet of the same block in the run (S9)
  await page.getByTestId('start').click();
  await page.goto(appUrl() + '#/uitvoeren/spiekbrief/block1');
  const sheet = page.locator('[data-sheet="exercise"]');
  expect(await sheet.locator('.explanation li').allInnerTexts()).toEqual(lines);
  await expect(sheet.locator('.meta2').first()).toHaveText(material);

  for (const n of [5, 6]) {
    // a fresh start: leave the app first (pagehide would write the running training back), then clear
    await page.goto(appUrl() + 'assets/OFL.txt');
    await page.evaluate(() => localStorage.clear());
    await training(page, n);
    const m = row(page, 'match');
    await toggle(m).click();
    const setup = (await details(m).getByTestId('details-setup').innerText()).replace(/^Indeling:\s*/, '');
    expect(await details(m).locator('.explanation li').allInnerTexts()).toEqual(fixture.match.explanation);
    const tip = details(m).getByTestId('details-tip');
    await expect(tip).toHaveCount(n === 5 ? 1 : 0);
    const tipText = n === 5 ? await tip.innerText() : '';
    await page.getByTestId('start').click();
    await page.goto(appUrl() + '#/uitvoeren/spiekbrief/match');
    const s10 = page.locator('[data-sheet="match"]');
    await expect(s10.locator('.sheet-sub')).toHaveText(setup);
    await expect(s10.getByTestId('swap-tip')).toHaveCount(n === 5 ? 1 : 0);
    if (n === 5) await expect(s10.getByTestId('swap-tip')).toHaveText(tipText);
  }
});

test('AC-69: stepper and "Vervang" work in an open card; only opening and closing changes nothing', async ({
  page,
}) => {
  await training(page, 6);
  const before = await storage(page);
  const shown = () =>
    page.locator('main').evaluate((m) => (m as HTMLElement).innerText.replace(/verder:.*$/m, '').trim());
  const warnings = await shown();
  for (const k of SEGMENTS) {
    await toggle(row(page, k)).click();
    await toggle(row(page, k)).click();
  }
  await toggle(row(page, 'block1')).click();
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  for (const card of (await page.locator('.cand').all()).slice(0, 3)) {
    await toggle(card).click();
    await toggle(card).click();
  }
  await page.getByRole('tab', { name: /^Met waarsch/ }).click();
  for (const card of (await page.locator('.cand').all()).slice(0, 2)) await toggle(card).click();
  await page.getByRole('link', { name: 'Terug naar training' }).click();
  expect(await storage(page)).toEqual(before);
  expect(await shown()).toEqual(warnings); // same blocks, durations and warnings
  // the stepper in an open card
  const b2 = row(page, 'block2');
  await toggle(b2).click();
  await b2.getByRole('button', { name: /langer|meer/ }).click();
  await expect(b2.locator('.seg-controls')).toContainText('11:00');
  await expect(details(b2)).toBeVisible();
  await b2.getByRole('link', { name: 'Vervang' }).click();
  await expect(page).toHaveURL(/#\/training\/vervang\/block2$/);
});

test('AC-70: at most one card open in S3 and in S3-T2; the tapped button stays in view', async ({ page }) => {
  await training(page, 6);
  await toggle(row(page, 'block1')).click();
  // the button of block 2 under the open block 1: it stays where it is when block 1 closes (ontwerp S3)
  // (with the button near the top; lower on the screen the page may lack the room above to keep it in place,
  // then the browser stops at the top and the button still stays in view)
  await toggle(row(page, 'block2')).evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 100));
  const y = async () => (await toggle(row(page, 'block2')).boundingBox())!.y;
  const before = await y();
  await toggle(row(page, 'block2')).click();
  expect(Math.abs((await y()) - before)).toBeLessThanOrEqual(1);
  await expect(toggle(row(page, 'block2'))).toBeInViewport({ ratio: 1 });
  await expect(details(row(page, 'block1'))).toHaveCount(0);
  await expect(toggle(row(page, 'block1'))).toHaveAttribute('aria-expanded', 'false');
  await expect(details(row(page, 'block2'))).toBeVisible();
  await toggle(row(page, 'match')).click();
  await expect(page.getByTestId('details')).toHaveCount(1);
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  const cards = page.locator('.cand');
  await toggle(cards.nth(0)).click();
  await toggle(cards.nth(1)).click();
  await expect(details(cards.nth(0))).toHaveCount(0);
  await expect(details(cards.nth(1))).toBeVisible();
  await expect(page.getByTestId('details')).toHaveCount(1);
  await page.getByRole('tab', { name: /^Met waarsch/ }).click();
  await toggle(cards.nth(0)).click();
  await page.getByRole('tab', { name: /^Past/ }).click();
  await expect(page.getByTestId('details')).toHaveCount(0); // the other tab's card closed (one at a time)
});

test('AC-71: everything closed after replacing, "Nieuwe training", "Aanpassen", reload and Blokken +/−; nothing stored', async ({
  page,
}) => {
  await training(page, 6);
  // the known keys; blockCount comes with Blokken +/− (B167)
  const keys = [...Object.keys(await storage(page)), `${PREFIX}:blockCount`].sort();
  const openB1 = () => toggle(row(page, 'block1')).click();
  // (a) replace the open block: closed; after opening the details of the new exercise
  await openB1();
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  const chosen = await page.locator('.cand .cand-name').first().innerText();
  await page.locator('.cand').first().getByRole('button', { name: 'Kies' }).click();
  await expectAllClosed(page);
  await openB1();
  expect(await details(row(page, 'block1')).locator('.explanation li').allInnerTexts()).toEqual(
    byName(chosen).explanation,
  );
  // (b) "Nieuwe training" in the same screen
  await page.getByRole('button', { name: 'Nieuwe training' }).click();
  await page.getByRole('button', { name: /^Ja/ }).click();
  await expect(page).toHaveURL(/#\/training$/);
  await expectAllClosed(page);
  await openB1();
  expect(await details(row(page, 'block1')).locator('.explanation li').allInnerTexts()).toEqual(
    byName(await nameOf(page, 'block1')).explanation,
  );
  // (c) start screen → "Aanpassen"
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await page.getByRole('link', { name: 'Aanpassen' }).click();
  await expectAllClosed(page);
  // (d) reload
  await openB1();
  await page.reload();
  await expectAllClosed(page);
  // (e) Blokken + and −
  await openB1();
  await page.getByRole('button', { name: '1 blok meer' }).click();
  await expectAllClosed(page);
  await openB1();
  await page.getByRole('button', { name: '1 blok minder' }).click();
  await expectAllClosed(page);
  // S3-T2: closed when opened again
  await row(page, 'block2').getByRole('link', { name: 'Vervang' }).click();
  await toggle(page.locator('.cand').first()).click();
  await page.getByRole('link', { name: 'Terug naar training' }).click();
  await row(page, 'block2').getByRole('link', { name: 'Vervang' }).click();
  await expectAllClosed(page);
  // nothing about the open state in the local storage
  const after = await storage(page);
  expect(Object.keys(after).sort()).toEqual(keys);
  expect(JSON.stringify(after)).not.toMatch(/details|expanded|open/i);
});

async function layoutCheck(page: Page, what: string) {
  // no horizontal overflow
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), what).toBe(true);
  const r = await page.evaluate(() => {
    const out: string[] = [];
    const box = (e: Element) => e.getBoundingClientRect();
    const others = [...document.querySelectorAll('main button, main a, header button, header a')].filter(
      (e) => !e.classList.contains('tgT') && !e.closest('.det'),
    );
    for (const b of document.querySelectorAll('.tgT')) {
      const a = box(b);
      if (a.width < 44 || a.height < 44) out.push(`size ${a.width}x${a.height}`);
      for (const o of others) {
        const c = box(o);
        if (c.width && a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom)
          out.push(`overlap with ${o.textContent?.trim() || o.getAttribute('aria-label')}`);
      }
      const card = b.closest('.seg-row, .cand')!;
      const k = box(card);
      if (a.top < k.top - 0.5 || a.bottom > k.bottom + 0.5 || a.right > k.right + 0.5) out.push('outside its card');
      // no text under the tap area: the name starts below it (S3) or left of it (S3-T2)
      const name = card.querySelector('.seg-name, .cand-name')!;
      const n = box(name);
      if (card.classList.contains('seg-row') && n.top < a.bottom - 0.5) out.push('name under the tap area');
      if (card.classList.contains('cand') && n.right > a.left + 0.5) out.push('name under the tap area');
    }
    return out;
  });
  expect(r, what).toEqual([]);
  const axe = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  expect(axe.violations, what).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test(`AC-72 (${theme}): 360 x 655, closed and one open: 44 x 44, no overlap, inside the card, contrast, no overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 655 });
    await training(page, 8, theme); // 8 children: W7 at the match
    await page.getByRole('button', { name: '1 blok meer' }).click();
    await page.getByRole('button', { name: '1 blok meer' }).click(); // 6 blocks
    await layoutCheck(page, 'S3 closed');
    for (const k of ['block1', 'block5', 'match']) {
      await toggle(row(page, k)).click();
      await page.waitForTimeout(250); // the turn of the icon (0.15 s)
      await layoutCheck(page, `S3 ${k} open`);
    }
    // a hit test in the middle of every visible button
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const b of await page.locator('.tgT').all()) {
      if (!(await b.isVisible())) continue;
      await b.scrollIntoViewIfNeeded();
      expect(
        await b.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }),
      ).toBe(true);
    }
    await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
    await layoutCheck(page, 'S3-T2 closed');
    await toggle(page.locator('.cand').first()).click();
    await page.waitForTimeout(250);
    await layoutCheck(page, 'S3-T2 open');
    await page.getByRole('tab', { name: /^Met waarsch/ }).click();
    await layoutCheck(page, 'S3-T2 Met waarschuwing');
  });
}

test('AC-73: a block whose exercise is no longer in the catalog has no button and gives no error', async ({ page }) => {
  const done = watchConsole(page);
  await training(page, 6);
  await page.evaluate((p) => {
    const t = JSON.parse(localStorage.getItem(`${p}:lastTraining`)!);
    t.blocks[1].exerciseId = 'fx-verdwenen';
    localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
  }, PREFIX);
  await page.reload();
  await expect(row(page, 'block2')).toContainText('Oefening niet meer in de catalogus');
  await expect(toggle(row(page, 'block2'))).toHaveCount(0);
  await expect(toggle(row(page, 'block1'))).toHaveCount(1);
  await toggle(row(page, 'block1')).click();
  await expect(details(row(page, 'block1'))).toBeVisible();
  done();
});

test('AC-74: the source link in the details (also the match), 44 px, opens in the browser; none in S3 when closed', async ({
  page,
}) => {
  await training(page, 6);
  await expect(page.locator('main a[href*="knvb"]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Bron: KNVB'); // B52 "Bron noemt geen veldmaat" may show
  for (const k of ['block1', 'match']) {
    await toggle(row(page, k)).click();
    const link = details(row(page, k)).getByRole('link', { name: 'Bron: KNVB Rinus' });
    await expect(link).toHaveAttribute('href', /^https:\/\/rinus\.knvb\.nl\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator('main a[href*="knvb"]')).toHaveCount(1); // one card open
});

for (const theme of ['light', 'dark'] as const) {
  test(`AC-75 (${theme}): S3-T2 in both tabs: the button right of the name, the name no button, no hint; "Kies" when open`, async ({
    page,
  }) => {
    await training(page, 6, theme);
    await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
    await expect(page.getByText('Tik op een naam voor de schets en de uitleg.')).toHaveCount(0);
    for (const tab of [/^Past/, /^Met waarsch/]) {
      await page.getByRole('tab', { name: tab }).click();
      for (const card of await page.locator('.cand').all()) {
        const name = await card.locator('.cand-name').innerText();
        await expect(card.getByRole('button', { name, exact: true })).toHaveCount(0);
        const n = (await card.locator('.cand-name').boundingBox())!;
        const b = (await toggle(card).boundingBox())!;
        const kies = (await card.getByRole('button', { name: 'Kies' }).boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(n.x + n.width); // right of the name
        expect(Math.abs(b.y + b.height / 2 - (n.y + 12))).toBeLessThanOrEqual(12); // on the line of the name
        expect(kies.y).toBeGreaterThanOrEqual(b.y + b.height + 7.5); // "Kies" 8 px below the tap area
        await expect(toggle(card)).toHaveAccessibleName(`Uitleg van ${name} tonen`);
      }
    }
    await page.getByRole('tab', { name: /^Past/ }).click();
    const card = page.locator('.cand').first();
    const name = await card.locator('.cand-name').innerText();
    await card.locator('.cand-name').click();
    await expect(page.getByTestId('details')).toHaveCount(0); // a tap on the name does nothing
    await toggle(card).click();
    await expect(details(card)).toBeVisible();
    await expect(toggle(card)).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(card)).toHaveAccessibleName(`Uitleg van ${name} verbergen`);
    await toggle(card).click();
    await expect(details(card)).toHaveCount(0);
    await expect(toggle(card)).toHaveAccessibleName(`Uitleg van ${name} tonen`);
    await toggle(card).click();
    await card.getByRole('button', { name: 'Kies' }).click();
    await expect(page).toHaveURL(/#\/training$/);
    await expect(row(page, 'block1').locator('.seg-name')).toContainText(name);
  });
}

test('AC-76: the help names the round button; opening and closing details makes no request', async ({ page }) => {
  await training(page, 6);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(`${r.method()} ${r.url()}`));
  for (const k of SEGMENTS) await toggle(row(page, k)).click();
  await toggle(row(page, 'match')).click();
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  for (const card of (await page.locator('.cand').all()).slice(0, 4)) await toggle(card).click();
  expect(requests).toEqual([]); // the sketches and texts are in the app
  await page.goto(appUrl() + '#/uitleg');
  const topic = page.locator('.acc details', { hasText: 'Aanpassen en waarschuwingen' });
  await topic.locator('summary').click();
  await expect(topic.locator('p')).toContainText(
    'Tik op het rondje met de pijl rechtsboven in een blok voor de schets en de uitleg; bij Vervang werkt dat net zo.',
  );
});
