// Step 5: preparation screens S1–S4 and local storage, against the production build with CSP.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PREFIX = 'o7:/training/';

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => {
    throw new Error(`browser dialog shown (AC-40): ${d.type()} ${d.message()}`);
  });
  await trackCspViolations(page);
});

async function chooseAndPropose(page: Page, n: number) {
  await page.getByRole('button', { name: String(n), exact: true }).click();
  await page.getByRole('button', { name: 'Maak voorstel' }).click();
}
const row = (page: Page, segment: string) => page.locator(`[data-segment="${segment}"]`);
const summary = (page: Page) => page.locator('.status-line');
async function blockIds(page: Page): Promise<string[]> {
  return page.evaluate((p) => {
    const t = JSON.parse(localStorage.getItem(`${p}:lastTraining`) ?? 'null');
    return ['block1', 'block2', 'block3'].map((k) => t.segments[k].exerciseId);
  }, PREFIX);
}

test('AC-38, NFR-09: a proposal in 2 taps, and in 3 taps via S2c', async ({ page }) => {
  const done = watchConsole(page);
  await page.goto(appUrl());
  await chooseAndPropose(page, 6); // taps 1 and 2
  await expect(page).toHaveURL(/#\/voorstel$/);
  await expect(page.getByRole('heading', { name: 'Voorstel' })).toBeVisible();
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen');

  await page.goto(appUrl());
  await expect(page.getByText('Laatst gemaakte training')).toBeVisible();
  await chooseAndPropose(page, 5); // taps 1, 2
  await expect(page.getByRole('dialog')).toContainText('Nieuwe training maken?');
  await expect(page.getByRole('dialog')).toContainText('wordt vervangen door een nieuw voorstel voor 5 kinderen');
  await page.getByRole('button', { name: 'Ja, maak nieuw voorstel' }).click(); // tap 3
  await expect(page).toHaveURL(/#\/voorstel$/);
  await expect(page.getByRole('button', { name: '5', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expectNoCspViolations(page);
  done();
});

test('S2c "Nee" keeps the training; "Maak voorstel" is off without a count (K03)', async ({ page }) => {
  await page.goto(appUrl());
  await expect(page.getByRole('button', { name: 'Maak voorstel' })).toBeDisabled();
  await chooseAndPropose(page, 6);
  const before = await blockIds(page);
  await page.goto(appUrl());
  await chooseAndPropose(page, 7);
  await page.getByRole('button', { name: 'Nee, houd mijn training' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await blockIds(page)).toEqual(before);
});

test('AC-20: only 4–8 can be chosen', async ({ page }) => {
  await page.goto(appUrl());
  const chips = page.getByRole('group', { name: 'Hoeveel kinderen zijn er?' }).getByRole('button');
  await expect(chips).toHaveText(['4', '5', '6', '7', '8']);
});

test('AC-14, AC-15, AC-17: W1, W2 and W4 appear and disappear; starting stays possible', async ({ page }) => {
  const done = watchConsole(page);
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);

  // W1 (AC-14)
  await row(page, 'closing').getByRole('button', { name: '1 minuut korter' }).click();
  await expect(summary(page)).toContainText('⚠ 1 afwijking.');
  await expect(summary(page)).toContainText('Totaal 59:00 min (eis: 60 min)');
  await expect(page.getByTestId('start')).toBeVisible();
  await row(page, 'closing').getByRole('button', { name: '1 minuut langer' }).click();
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen');

  // W2 (AC-15)
  for (let i = 0; i < 5; i++) await row(page, 'drinkBreak').getByRole('button', { name: '1 minuut korter' }).click();
  await expect(summary(page)).toContainText('Geen drinkpauze (eis: drinkpauze)');
  await expect(row(page, 'drinkBreak')).toContainText('⚠ Geen drinkpauze (eis: drinkpauze)');
  await page.getByRole('button', { name: 'Herstel standaardverdeling' }).click(); // K08
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen');
  await expect(page.getByRole('button', { name: 'Herstel standaardverdeling' })).toHaveCount(0);

  // W4 (AC-17)
  await row(page, 'block2').getByRole('button', { name: '1 minuut langer' }).click();
  await expect(summary(page)).toContainText('Blok 2: 11:00 min (eis: blok ≤ 10 min)');
  await expect(row(page, 'block2')).toContainText('⚠ Meer dan 10 min (eis: blok ≤ 10 min)');
  await row(page, 'block2').getByRole('button', { name: '1 minuut korter' }).click();
  await expect(row(page, 'block2')).not.toContainText('Meer dan 10 min');
  await expectNoCspViolations(page);
  done();
});

test('AC-18, AC-29: replace a block from "Met waarschuwing" → W5; back to "Past" → gone', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 5);
  await row(page, 'block3').getByRole('link', { name: 'Vervang' }).click();
  await expect(page.getByRole('heading', { name: 'Vervang blok 3' })).toBeVisible();
  await page.getByRole('tab', { name: /Met waarsch/ }).click();
  const delta = page.locator('[data-exercise="fx-delta"]');
  await expect(delta).toContainText('⚠ Voor 6–8 kinderen, je hebt er 5');
  await delta.getByRole('button', { name: 'Kies' }).click();
  await expect(page).toHaveURL(/#\/voorstel$/);
  await expect(summary(page)).toContainText('Blok 3: voor 6–8 kinderen, je hebt er 5');
  await expect(row(page, 'block3')).toContainText('Testvorm Delta');
  // AC-18: changing the number of children so that it fits again removes W5
  await page.getByRole('button', { name: '6', exact: true }).click();
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen');
});

test('replace panel: sketch and explanation on tap; source link safe (FR-21)', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  const card = page.locator('.cand').first();
  await card.locator('.cand-name').click();
  await expect(card.locator('.sketch svg')).toBeVisible();
  await expect(card.locator('.explanation li')).toHaveCount(2);
  const link = card.getByRole('link', { name: 'Bron: KNVB Rinus ↗' });
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link).toHaveAttribute('target', '_blank');
  await expectNoCspViolations(page);
});

test('AC-24, FR-14: 8 children → W7 at the match in the proposal', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 8);
  await expect(summary(page)).toContainText(
    'Partijveld 40 x 20 m past niet in je ruimte van 25 x 34 m (eis: past in je ruimte)',
  );
  await expect(row(page, 'match')).toContainText('⚠ Veld 40 x 20 m past niet in 25 x 34 m');
  await page.getByRole('button', { name: '6', exact: true }).click(); // W7 disappears again
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen');
});

test('AC-21, AC-22: match setup per number of children in S3', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 7);
  await expect(row(page, 'match')).toContainText('4 tegen 3 · 30 x 15 m');
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen'); // no W7 at 7 (AC-22)
  await page.getByRole('button', { name: '4', exact: true }).click();
  await expect(row(page, 'match')).toContainText('2 tegen 2 · 20 x 10 m');
});

test('AC-28: a block whose source names more than 10 min shows the source duration and "korter gepland"', async ({
  page,
}) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  // The random proposal may already have fx-echo in block 1; the replace panel then does not list it.
  if (!(await row(page, 'block1').innerText()).includes('Testvorm Echo')) {
    await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
    await page.locator('[data-exercise="fx-echo"]').getByRole('button', { name: 'Kies' }).click();
  }
  await expect(row(page, 'block1')).toContainText('bron 15 min');
  await expect(row(page, 'block1')).toContainText('Bron noemt 15 min, hier korter gepland');
});

test('AC-44: no control for the match duration; other changes keep it at 15:00', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  await expect(row(page, 'match').getByRole('button')).toHaveCount(0);
  await expect(row(page, 'match')).toContainText('15:00 vast');
  await row(page, 'block1').getByRole('button', { name: '1 minuut korter' }).click();
  await expect(row(page, 'match')).toContainText('15:00 vast');
  await expect(summary(page)).toContainText('Totaal 59:00 min');
});

test('AC-47: "Nieuw voorstel" once, after confirmation; no overlap with N >= 6', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6); // N = 7 at 25 x 34 m in the fixture
  const before = await blockIds(page);
  await page.getByRole('button', { name: 'Nieuw voorstel' }).click();
  await expect(page.getByRole('dialog')).toContainText('Nieuwe training maken?');
  await page.getByRole('button', { name: 'Ja, maak nieuw voorstel' }).click();
  await expect.poll(() => blockIds(page)).not.toEqual(before);
  const after = await blockIds(page);
  expect(after.filter((id) => before.includes(id))).toEqual([]);
});

test('AC-42 (partly): reload brings back settings and the last training; a clean context has the defaults', async ({
  page,
  browser,
}) => {
  await page.goto(appUrl());
  await page.getByRole('link', { name: 'Instellingen' }).click();
  await page.getByRole('button', { name: '1 meter korter' }).click();
  await page.getByRole('button', { name: 'Donker' }).click();
  await page.getByRole('group', { name: '🔔 Geluid' }).getByRole('button', { name: 'Uit' }).click();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await chooseAndPropose(page, 5);
  await row(page, 'block1').getByRole('button', { name: '1 minuut korter' }).click();
  const ids = await blockIds(page);

  await page.reload();
  await page.goto(appUrl());
  await expect(page.getByText('Gemaakt op')).toContainText('5 kinderen');
  await expect(page.getByText('⚠ 1 afwijking')).toBeVisible();
  expect(await blockIds(page)).toEqual(ids);
  await page.getByRole('link', { name: 'Instellingen' }).click();
  await expect(page.getByRole('group', { name: 'Lengte' })).toContainText('33 m');
  await expect(page.getByRole('button', { name: 'Donker' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('group', { name: '🔔 Geluid' }).getByRole('button', { name: 'Uit' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const other = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const p2 = await other.newPage();
  await p2.goto(appUrl());
  await expect(p2.getByText('Laatst gemaakte training', { exact: true })).toHaveCount(0);
  await expect(p2.getByText('Ruimte 25 x 34 m')).toBeVisible();
  await other.close();
});

test('B86: with the dark theme on, S1–S4 stay light; execution mode follows the theme', async ({ page }) => {
  await page.goto(appUrl());
  await page.getByRole('link', { name: 'Instellingen' }).click();
  await page.getByRole('button', { name: 'Donker' }).click();
  const theme = () => page.locator('.app').getAttribute('data-theme');
  expect(await theme()).toBe('light'); // S1
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  expect(await theme()).toBe('light'); // S2
  await chooseAndPropose(page, 6);
  expect(await theme()).toBe('light'); // S3/S4
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByTestId('start').click(); // execution mode (S7)
  expect(await theme()).toBe('dark');
});

test('AC-45 (B99): room too small for every exercise → S3-M, nothing replaced', async ({ page }) => {
  await page.goto(appUrl('catalog-all-sized'));
  await page.evaluate((p) => {
    localStorage.setItem(
      `${p}:settings`,
      JSON.stringify({ schemaVersion: 1, room: { length: 9, width: 8 }, theme: 'light', sound: true, vibration: true }),
    );
  }, PREFIX);
  await page.reload();
  await chooseAndPropose(page, 6);
  await expect(page).toHaveURL(/#\/geen-voorstel$/);
  await expect(page.getByRole('alert')).toContainText('⚠ Geen voorstel mogelijk');
  await expect(page.getByRole('alert')).toContainText('Er is geen oefening die past in je ruimte van 8 x 9 m.');
  await expect(page.getByRole('alert')).toContainText('De kleinste oefening in de app vraagt 10 x 10 m.');
  await page.getByRole('link', { name: 'Ruimte wijzigen' }).click();
  await expect(page.getByRole('heading', { name: 'Instellingen' })).toBeVisible();
  expect(await page.evaluate((p) => localStorage.getItem(`${p}:lastTraining`), PREFIX)).toBeNull();
});

test('AC-49 (B82, B99): no exercise for 4 children → S3-M count variant, no proposal', async ({ page }) => {
  await page.goto(appUrl('catalog-count-gap'));
  await chooseAndPropose(page, 4);
  await expect(page).toHaveURL(/#\/geen-voorstel$/);
  await expect(page.getByRole('alert')).toContainText('Er is geen oefening voor 4 kinderen.');
  await page.getByRole('link', { name: 'Ander aantal kiezen' }).click();
  await chooseAndPropose(page, 5);
  await expect(page).toHaveURL(/#\/voorstel$/);
});

test('AC-35, AC-40: no input fields, no browser dialogs, no English default texts', async ({ page }) => {
  await page.goto(appUrl());
  const screens = async () => {
    const fields = await page.locator('input, textarea, select, [contenteditable="true"]').count();
    expect(fields, `input fields on ${page.url()}`).toBe(0);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/\b(the|and|loading|error|cancel|submit|settings|back|undefined|null|NaN)\b/i);
  };
  await screens(); // S2a
  await chooseAndPropose(page, 6);
  await screens(); // S3
  await row(page, 'block1').getByRole('link', { name: 'Vervang' }).click();
  await screens(); // S3-T2
  await page.goto(appUrl() + '#/');
  await screens(); // S2b
  await chooseAndPropose(page, 5);
  await screens(); // S2c
  await page.goto(appUrl() + '#/instellingen');
  await screens(); // S1
  await expectNoCspViolations(page);
});

test('AC-43 (partly): only GET to the own address, no body, no entered value in the requests', async ({ page }) => {
  const requests: { method: string; url: string; body: string | null; headers: Record<string, string> }[] = [];
  page.on('request', (r) =>
    requests.push({ method: r.method(), url: r.url(), body: r.postData(), headers: r.headers() }),
  );
  await page.goto(appUrl());
  await page.getByRole('link', { name: 'Instellingen' }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '1 meter korter' }).click(); // 31 m
  await page.getByRole('button', { name: 'Donker' }).click();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await chooseAndPropose(page, 7);
  await row(page, 'block2').getByRole('button', { name: '1 minuut langer' }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.reload();

  expect(requests.length).toBeGreaterThan(0);
  const origin = new URL(appUrl()).origin;
  for (const r of requests) {
    expect(r.method, r.url).toBe('GET');
    expect(r.body, r.url).toBeNull();
    const u = new URL(r.url);
    expect(u.origin, r.url).toBe(origin);
    expect(u.search, r.url).toBe('');
    expect(u.pathname, r.url).toMatch(/^\/training\/(assets\/[\w.-]+\.(js|css))?$/);
    // Where an entered value could leak: the URL (checked above), cookies, the referrer, custom headers.
    expect(r.headers.cookie, r.url).toBeUndefined();
    if (r.headers.referer) expect(new URL(r.headers.referer).search, r.url).toBe('');
    expect(
      Object.keys(r.headers).filter((h) => h.startsWith('x-')),
      r.url,
    ).toEqual([]);
  }
});

test('a failing write: the notice shows once and the app keeps working (architectuur §2.2)', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  const done = watchConsole(page);
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  await expect(page.getByRole('status')).toHaveText('Instellingen worden op deze telefoon niet onthouden.');
  await expect(summary(page)).toHaveText('✓ 60:00 min · voldoet aan alle eisen'); // works in memory
  await row(page, 'closing').getByRole('button', { name: '1 minuut korter' }).click();
  await expect(summary(page)).toContainText('Totaal 59:00 min');
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  await expect(page.getByText('Gemaakt op')).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0); // once
  done();
});

test('an exercise that is no longer in the catalog (architectuur §3.5)', async ({ page }) => {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  await page.evaluate((p) => {
    const t = JSON.parse(localStorage.getItem(`${p}:lastTraining`)!);
    t.segments.block2.exerciseId = 'fx-verdwenen';
    localStorage.setItem(`${p}:lastTraining`, JSON.stringify(t));
  }, PREFIX);
  await page.goto(appUrl() + '#/');
  await page.reload();
  await expect(page.locator('.card-last')).toContainText('Oefening niet meer in de catalogus');
  await page.getByRole('link', { name: 'Aanpassen' }).click();
  await expect(row(page, 'block2')).toContainText('Oefening niet meer in de catalogus');
  await expect(row(page, 'block2')).toContainText('⚠ Deze oefening staat niet meer in de catalogus.');
});

async function toS2c(page: Page) {
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  if ((await page.getByRole('dialog').count()) === 0) {
    // there was no training yet: now there is one
    await page.goto(appUrl() + '#/');
    await chooseAndPropose(page, 5);
  }
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function toS3M(page: Page) {
  await page.goto(appUrl('catalog-count-gap'));
  await chooseAndPropose(page, 4);
  await expect(page.getByRole('alert')).toBeVisible();
}

test('contrast (axe-core) on S1–S4 in the light theme', async ({ page }) => {
  const check = async (name: string) => {
    const r = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(r.violations, name).toEqual([]);
  };
  await page.goto(appUrl());
  await check('S2a');
  await chooseAndPropose(page, 8);
  await check('S3/S4 with W7');
  await row(page, 'block2').getByRole('link', { name: 'Vervang' }).click();
  await check('S3-T2');
  await page.goto(appUrl() + '#/');
  await check('S2b');
  await page.goto(appUrl() + '#/instellingen');
  await check('S1');
  await toS2c(page);
  await check('S2c');
  await toS3M(page);
  await check('S3-M');
});

test('controls in S1–S4 are at least 44 x 44 px (B38)', async ({ page }) => {
  const tooSmall = () =>
    page.$$eval('button, a', (els) =>
      els
        .map((e) => ({ t: (e as HTMLElement).innerText.trim(), r: e.getBoundingClientRect() }))
        .filter((x) => x.r.width > 0 && (x.r.width < 44 || x.r.height < 44))
        .map((x) => `${x.t} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`),
    );
  await page.goto(appUrl());
  await chooseAndPropose(page, 6);
  for (const url of ['#/', '#/voorstel', '#/voorstel/vervang/block1', '#/instellingen']) {
    await page.goto(appUrl() + url);
    expect(await tooSmall(), url).toEqual([]);
  }
  await toS2c(page);
  expect(await tooSmall(), 'S2c').toEqual([]);
  await toS3M(page);
  expect(await tooSmall(), 'S3-M').toEqual([]);
});

test('"Kan de oefeningen niet laden" when the catalog does not load (B105); retry reloads', async ({ page }) => {
  let block = true;
  await page.route(/\/assets\/catalog-[\w-]+\.js$/, (r) => (block ? r.abort() : r.continue()));
  await page.goto(appUrl());
  await expect(page.getByRole('alert')).toContainText('⚠ Kan de oefeningen niet laden');
  await expect(page.getByRole('alert')).toContainText('Controleer je internet en probeer het opnieuw.');
  await expect(page.getByRole('alert')).not.toContainText('staan nog op deze telefoon'); // nothing remembered
  block = false;
  await page.getByRole('button', { name: 'Opnieuw proberen' }).click();
  await expect(page.getByText('Hoeveel kinderen zijn er?')).toBeVisible();
  await chooseAndPropose(page, 6);
  block = true;
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Je instellingen en je training staan nog op deze telefoon.');
  await expectNoCspViolations(page);
});
