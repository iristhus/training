// W-08 (B191, B194; stijl-kalklijn.md §12.2): renders the app icons from the SVG sources in icons-src/
// to the PNG files in public/. Run by hand after changing a source: `node scripts/build-icons.mjs`.
// Uses the Chromium of @playwright/test (already a dev dependency); nothing is downloaded.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const ICONS = [
  { src: 'icons-src/icon-any.svg', out: 'public/icons/icon-192.png', size: 192 },
  { src: 'icons-src/icon-any.svg', out: 'public/icons/icon-512.png', size: 512 },
  { src: 'icons-src/icon-maskable.svg', out: 'public/icons/icon-maskable-192.png', size: 192 },
  { src: 'icons-src/icon-maskable.svg', out: 'public/icons/icon-maskable-512.png', size: 512 },
  { src: 'icons-src/favicon.svg', out: 'public/favicon-32.png', size: 32 },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const { src, out, size } of ICONS) {
    const svg = readFileSync(src, 'utf8').replace(/width="512" height="512"/, `width="${size}" height="${size}"`);
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
    );
    writeFileSync(
      out,
      await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }),
    );
    console.log(`${out} (${size} x ${size})`);
  }
} finally {
  await browser.close();
}
