import { expect, type Page } from '@playwright/test';
import { FIXTURE_SERVERS, PRODUCTION_PORT } from '../../playwright.config';

export const appUrl = (server: keyof typeof FIXTURE_SERVERS | 'production' = 'catalog') =>
  `http://localhost:${server === 'production' ? PRODUCTION_PORT : FIXTURE_SERVERS[server]}/training/`;

/** Collects console errors, page errors and CSP violations; the test fails on any (P09). */
export function watchConsole(page: Page): () => void {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning' || /Content.Security.Policy/i.test(m.text()))
      problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return () => expect(problems, 'console').toEqual([]);
}

/** Registers CSP violations from inside the page as well (securitypolicyviolation). */
export async function trackCspViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
}
export async function expectNoCspViolations(page: Page): Promise<void> {
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
}
