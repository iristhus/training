// Step 1: the production build loads with the CSP <meta> as first element and 0 violations (P07, P09).
import { expect, test } from '@playwright/test';
import { CSP } from '../../vite.config';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

test('production build: CSP meta first in <head>, 0 violations, no console errors', async ({ page }) => {
  const done = watchConsole(page);
  await trackCspViolations(page);
  await page.goto(appUrl());
  await expect(page.getByRole('heading', { name: 'Training O7' })).toBeVisible();

  const first = await page.evaluate(() => {
    const el = document.head.firstElementChild;
    return { tag: el?.tagName, equiv: el?.getAttribute('http-equiv'), content: el?.getAttribute('content') };
  });
  expect(first).toEqual({ tag: 'META', equiv: 'Content-Security-Policy', content: CSP });
  expect(CSP).not.toContain('unsafe-inline');
  expect(CSP).not.toContain('unsafe-eval');

  await expectNoCspViolations(page);
  done();
});

test('the CSP check itself works: an inline script is blocked and reported', async ({ page }) => {
  await trackCspViolations(page);
  await page.goto(appUrl());
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__ran = true';
    document.body.appendChild(s);
  });
  expect(await page.evaluate(() => (window as unknown as { __ran?: boolean }).__ran)).toBeUndefined();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp.length))
    .toBeGreaterThan(0);
});

test('B153 point 6: the font licence is published next to the font file', async ({ request }) => {
  const r = await request.get(appUrl('production') + 'assets/OFL.txt');
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain('SIL OPEN FONT LICENSE Version 1.1');
});
