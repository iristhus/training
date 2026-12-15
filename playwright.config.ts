import { defineConfig, devices } from '@playwright/test';

// e2e against the production build with CSP (vite preview), only Chromium at 360 x 780 (P05, P09, P14).
// Until the real catalog exists (step 9) the app is built on fixture catalogs (bouwplan step 1).
/** Port of the production build of the real catalog (dist/). */
export const PRODUCTION_PORT = 4176;

export const FIXTURE_SERVERS = {
  catalog: 4173,
  'catalog-all-sized': 4174,
  'catalog-count-gap': 4175,
} as const;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Pixel 7'],
    browserName: 'chromium',
    viewport: { width: 360, height: 780 },
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
    serviceWorkers: 'block',
  },
  webServer: [
    // The production build of the real catalog (catalog/, step 9): `npm run build` must have run.
    {
      command: `npx vite preview --outDir dist --port ${PRODUCTION_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${PRODUCTION_PORT}/training/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    ...Object.entries(FIXTURE_SERVERS).map(([name, port]) => ({
      command: `npm run build:fixture -- tests/fixtures/${name}.json && npx vite preview --outDir dist-fixture/${name} --port ${port} --strictPort --bypass-lock`,
      url: `http://localhost:${port}/training/`,
      reuseExistingServer: false,
      timeout: 120_000,
    })),
  ],
});
