// W-06 (FR-24, B176, B177; ontwerp v7 S13, K44, A15): the help "Zo werkt de app".
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PREFIX = 'o7:/training/';
const TOPICS = [
  'Wat doet de app?',
  'Een training maken',
  'Aanpassen en waarschuwingen',
  'Op het veld',
  'Instellingen',
  'Waar komen de oefeningen vandaan?',
  'Wat onthoudt de app?',
];
const help = (page: Page) => page.getByRole('link', { name: 'Uitleg' });
const topics = (page: Page) => page.locator('.acc details');
const storage = (page: Page) =>
  page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
async function withTraining(page: Page, theme: 'light' | 'dark' = 'light') {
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
  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.getByRole('button', { name: 'Maak training' }).click();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
}

test.beforeEach(async ({ page }) => {
  await trackCspViolations(page);
});

test('AC-59, AC-66: the ?-button between title and gear on S2a and S2b; opens S13 with the seven topics; never by itself', async ({
  page,
}) => {
  const done = watchConsole(page);
  await page.goto(appUrl());
  await expect(page).toHaveURL(/#\/$/); // AC-66: the first time the start screen, not the help
  const head = page.locator('.ph-head');
  expect(
    await head.locator('h1, a').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.textContent)),
  ).toEqual(['Training O7', 'Uitleg', 'Instellingen']); // title → ? → gear (K44)
  await help(page).click();
  await expect(page).toHaveURL(/#\/uitleg$/);
  await expect(page.getByRole('heading', { name: 'Zo werkt de app' })).toBeVisible();
  await expect(topics(page).locator('summary span')).toHaveText(TOPICS);
  // S2b too
  await page.goto(appUrl() + '#/');
  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.getByRole('button', { name: 'Maak training' }).click();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await expect(help(page)).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/#\/$/); // AC-66: not by itself after a reload either
  await expectNoCspViolations(page);
  done();
});

test('AC-59: no ?-button and no way to the help on the other screens', async ({ page }) => {
  await withTraining(page);
  for (const url of ['#/instellingen', '#/training', '#/training/vervang/block1']) {
    await page.goto(appUrl() + url);
    await expect(help(page), url).toHaveCount(0);
  }
  await page.goto(appUrl() + '#/');
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/#\/uitvoeren$/);
  await expect(help(page)).toHaveCount(0); // S7
  await page.getByRole('link', { name: /^Spiekbrief/ }).click();
  await expect(help(page)).toHaveCount(0); // S9
});

test('AC-60, AC-64: back from the help (header button and Android back) changes nothing; no request, storage the same', async ({
  page,
}) => {
  await withTraining(page);
  await page.getByRole('link', { name: 'Aantal' }).click(); // a number for today (B83)
  await page.getByRole('button', { name: '7', exact: true }).click();
  await page.getByRole('button', { name: 'Klaar' }).click();
  await page.getByRole('button', { name: '5', exact: true }).click(); // chosen, not used (B177)
  const before = await storage(page);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(`${r.method()} ${r.url()}`));

  await help(page).click();
  for (let i = 0; i < 7; i++) await topics(page).nth(i).locator('summary').click(); // open all
  for (let i = 0; i < 7; i++) await topics(page).nth(i).locator('summary').click(); // and close
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await help(page).click();
  await page.goBack(); // Android back
  await expect(page).toHaveURL(/#\/$/);

  expect(await storage(page)).toEqual(before); // AC-60, AC-64: nothing changed, nothing new stored
  expect(requests).toEqual([]); // AC-64: no request at all (the text is in the app)
  await expect(page.getByRole('dialog')).toHaveCount(0); // no S2c
  await expect(page.locator('.card-last')).toContainText('vandaag 7');
  await expect(page.getByRole('button', { name: '5', exact: true })).toHaveAttribute('aria-pressed', 'true'); // B177
});

test('AC-61: all topics closed at opening; a tap opens, a second tap closes; two at once; closed again after reopening', async ({
  page,
}) => {
  await page.goto(appUrl());
  await help(page).click();
  const t = topics(page);
  await expect(t).toHaveCount(7);
  for (let i = 0; i < 7; i++) await expect(t.nth(i)).not.toHaveAttribute('open', '');
  await expect(t.nth(1).locator('p')).toBeHidden();
  await t.nth(1).locator('summary').click();
  await expect(t.nth(1).locator('p')).toBeVisible();
  await expect(t.nth(1).locator('p')).toContainText('Maak training');
  await t.nth(1).locator('summary').click();
  await expect(t.nth(1).locator('p')).toBeHidden();
  await t.nth(0).locator('summary').click();
  await t.nth(3).locator('summary').click();
  await expect(t.nth(0).locator('p')).toBeVisible();
  await expect(t.nth(3).locator('p')).toBeVisible();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await help(page).click();
  for (let i = 0; i < 7; i++) await expect(topics(page).nth(i)).not.toHaveAttribute('open', '');
});

for (const theme of ['light', 'dark'] as const) {
  test(`AC-65 (${theme}): 44 px controls, contrast (axe) closed and open, title on one line, header not higher`, async ({
    page,
  }) => {
    const axe = async (name: string) => {
      const r = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(r.violations, `${theme} ${name}`).toEqual([]);
    };
    await withTraining(page, theme);
    // the header of S2b with the ?-button is as high as a header with one button (63 px, K44)
    const headH = await page.locator('.ph-head').evaluate((e) => e.getBoundingClientRect().height);
    expect(headH).toBeCloseTo(63, 0);
    const box = (await help(page).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await axe('S2b');
    await help(page).click();
    const back = (await page.getByRole('link', { name: 'Terug naar startscherm' }).boundingBox())!;
    expect(Math.min(back.width, back.height)).toBeGreaterThanOrEqual(44);
    for (const s of await topics(page).locator('summary').all()) {
      const b = (await s.boundingBox())!;
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
    }
    const title = page.getByRole('heading', { name: 'Zo werkt de app' });
    const lh = await title.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
    expect((await title.boundingBox())!.height).toBeLessThan(lh * 1.5); // one line
    await axe('S13 closed');
    for (let i = 0; i < 7; i++) await topics(page).nth(i).locator('summary').click();
    await axe('S13 open');
  });
}

test('S13 compact on 360 x 655: closed, all seven topics in view without scrolling; the hint only with more below', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 655 });
  await page.goto(appUrl());
  await help(page).click();
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
  await expect(page.getByTestId('scroll-hint')).toHaveCount(0);
  for (let i = 0; i < 7; i++) await topics(page).nth(i).locator('summary').click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.getByTestId('scroll-hint')).toHaveText('verder: meer onderwerpen');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByTestId('scroll-hint')).toHaveCount(0);
});
