// Step 9: smoke test on the production build with the approved catalog (catalog/, B136).
import { expect, test } from '@playwright/test';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

test('the real catalog: version in S1, a proposal for every number 4–8, cheat sheet opens, 0 CSP violations', async ({
  page,
}) => {
  const done = watchConsole(page);
  await trackCspViolations(page);
  await page.goto(appUrl('production'));
  await page.getByRole('link', { name: 'Instellingen' }).click();
  await expect(page.getByText('Catalogus: versie 1.0 (2026-12-15)')).toBeVisible();
  await page.getByRole('link', { name: 'Terug naar startscherm' }).click();
  for (const n of [4, 5, 6, 7, 8]) {
    await page.goto(appUrl('production') + '#/');
    await page.getByRole('button', { name: String(n), exact: true }).click();
    await page.getByRole('button', { name: 'Maak training' }).click();
    if (await page.getByRole('dialog').count())
      await page.getByRole('button', { name: 'Ja, maak nieuwe training' }).click();
    await expect(page).toHaveURL(/#\/training$/); // never S3-M with the real catalog (AC-50)
    // FR-14: only W7 at the match may appear in a proposal (8 children)
    if (n === 8) await expect(page.locator('.status-line')).toContainText('Partijveld 40 x 20 m');
    else await expect(page.locator('.status-line')).toHaveCount(0); // no deviations (W-03: nothing shown)
  }
  await page.getByTestId('start').click();
  await page.getByRole('link', { name: /^Spiekbrief/ }).click();
  await expect(page.locator('.sheet-body .sketch svg')).toBeVisible();
  await expect(page.locator('.sheet-body').getByRole('link', { name: 'Bron: KNVB Rinus' })).toHaveAttribute(
    'href',
    /^https:\/\/(rinus\.knvb\.nl|www\.knvb\.nl|knvb\.nl)\//,
  );
  await expectNoCspViolations(page);
  done();
});
