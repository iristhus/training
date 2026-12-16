// W-08 (B191–B195, FR-26): the app on the home screen, light variant. A web manifest and own icons,
// no service worker, no install button, the status bar colour follows the app theme (K46, K47).
// What only the phone can show (adding, standalone window, same storage, orientation) is checked on
// the emulator and the S24 (AC-77–AC-79, AC-81, AC-83); this file covers what the build must provide.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { CSP } from '../../vite.config';
import { appUrl, expectNoCspViolations, trackCspViolations, watchConsole } from './helpers';

const PRODUCTION = appUrl('production');
const GREEN = '#0B5D2A';
const DARK_HEADER = '#11261A';

/** Width and height from the IHDR chunk of a PNG. */
function pngSize(b: Buffer): { width: number; height: number } {
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test('AC-77, AC-80: the manifest (stijl-kalklijn.md §12.3) with own PNG icons, all on the own address', async ({
  page,
  request,
}) => {
  await page.goto(PRODUCTION);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/training/manifest.webmanifest');
  const url = new URL(href!, PRODUCTION);
  const res = await request.get(url.href);
  expect(res.status()).toBe(200);
  const m = await res.json();
  expect(m).toMatchObject({
    id: '/training/',
    name: 'Training O7',
    short_name: 'Training O7',
    lang: 'nl',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: GREEN,
    background_color: GREEN,
  });
  // start_url and scope resolve to the app itself (B61), id against the origin
  expect(new URL(m.start_url, url).href).toBe(PRODUCTION);
  expect(new URL(m.scope, url).href).toBe(PRODUCTION);
  expect(new URL(m.id, url).href).toBe(PRODUCTION);

  const icons = m.icons as { src: string; sizes: string; type: string; purpose: string }[];
  expect(icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual([
    '192x192 any',
    '192x192 maskable',
    '512x512 any',
    '512x512 maskable',
  ]);
  for (const icon of icons) {
    expect(icon.type).toBe('image/png');
    const iconUrl = new URL(icon.src, url);
    expect(iconUrl.origin, icon.src).toBe(new URL(PRODUCTION).origin); // AC-80 (3): no other host
    expect(iconUrl.pathname.startsWith('/training/'), icon.src).toBe(true);
    const r = await request.get(iconUrl.href);
    expect(r.status(), icon.src).toBe(200);
    const [w, h] = icon.sizes.split('x').map(Number);
    expect(pngSize(await r.body()), icon.src).toEqual({ width: w, height: h });
  }
  // AC-80 (3): no address of another host anywhere in the manifest
  expect(JSON.stringify(m)).not.toMatch(/https?:|\/\//);
});

// Chromium parses the linked manifest without errors. Installability itself is not asserted here:
// Page.getInstallabilityErrors stays empty in headless Chromium even with no icons (mutation-checked),
// so AC-77 rests on the emulator and the S24 (w08-bouwverslag.md §3).
test('AC-77: Chromium finds and parses the linked manifest without errors', async ({ page }) => {
  await page.goto(PRODUCTION);
  await expect(page.getByRole('heading', { name: 'Training O7' })).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const manifest = await cdp.send('Page.getAppManifest');
  expect(manifest.url).toBe(`${PRODUCTION}manifest.webmanifest`);
  expect(manifest.errors).toEqual([]);
  expect(JSON.parse(manifest.data ?? '{}').short_name).toBe('Training O7');
});

test('favicons (stijl-kalklijn.md §12.2): SVG and a 32 px PNG, both from the own address', async ({
  page,
  request,
}) => {
  await page.goto(PRODUCTION);
  const links = await page
    .locator('link[rel="icon"]')
    .evaluateAll((els) => els.map((e) => [e.getAttribute('href'), e.getAttribute('type'), e.getAttribute('sizes')]));
  expect(links).toEqual([
    ['/training/favicon.svg', 'image/svg+xml', null],
    ['/training/favicon-32.png', 'image/png', '32x32'],
  ]);
  const svg = await request.get(`${PRODUCTION}favicon.svg`);
  expect(svg.status()).toBe(200);
  expect(await svg.text()).not.toMatch(/href=|<image|<script|font-family/); // own drawing, no external parts
  const png = await request.get(`${PRODUCTION}favicon-32.png`);
  expect(pngSize(await png.body())).toEqual({ width: 32, height: 32 });
});

test('K46: <meta name="theme-color"> follows the app theme (light #0B5D2A, dark #11261A)', async ({ page }) => {
  const done = watchConsole(page);
  await trackCspViolations(page);
  await page.goto(PRODUCTION);
  const themeColor = page.locator('meta[name="theme-color"]');
  await expect(themeColor).toHaveCount(1);
  await expect(themeColor).not.toHaveAttribute('media', /.*/); // the app setting, not the phone's
  await expect(themeColor).toHaveAttribute('content', GREEN);
  await page.getByRole('link', { name: 'Instellingen' }).click();
  await page.getByRole('button', { name: 'Donker' }).click();
  await expect(themeColor).toHaveAttribute('content', DARK_HEADER);
  await page.reload(); // the stored theme is applied at start-up as well
  await expect(themeColor).toHaveAttribute('content', DARK_HEADER);
  await page.getByRole('button', { name: 'Licht' }).click();
  await expect(themeColor).toHaveAttribute('content', GREEN);
  await expectNoCspViolations(page);
  done();
});

test('AC-80, B12, K47: no service worker, no install button; CSP keeps worker-src none and manifest-src self', async ({
  page,
}) => {
  // The CSP of the build (AC-80 (4)): unchanged, no new host
  expect(CSP).toContain("worker-src 'none'");
  expect(CSP).toContain("manifest-src 'self'");
  expect(CSP).not.toMatch(/https?:/);
  // The build itself: nothing registers a worker or listens for the install prompt (playwright.config
  // blocks service workers, so a check in the page alone would prove nothing).
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(js|html|webmanifest)$/.test(f)) files.push(p);
    }
  };
  walk('dist');
  expect(files.length).toBeGreaterThan(3);
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    expect(text, f).not.toMatch(/serviceWorker|beforeinstallprompt|\.prompt\(\)/);
  }
  await page.goto(PRODUCTION);
  await expect(page.getByRole('heading', { name: 'Training O7' })).toBeVisible();
  await expect(page.getByText(/install/i)).toHaveCount(0);
  await expect(page.getByText(/beginscherm/i)).toHaveCount(0);
});
