// Performance budget (architectuur §5.4, R16): JS+CSS at first load <= 150 kB gzip,
// catalog including sketches <= 300 kB gzip. Warns on overrun; does not fail the build.
// Usage: node scripts/check-bundle-size.mjs [distDir]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = join(process.argv[2] ?? 'dist', 'assets');
const KB = 1024;
let app = 0;
let catalog = 0;
let font = 0;
for (const f of readdirSync(dir)) {
  // B147, K36: the bundled woff2 is compressed already; counted as is, on top of JS+CSS.
  if (/\.woff2$/.test(f)) {
    font += readFileSync(join(dir, f)).length;
    continue;
  }
  if (!/\.(js|css)$/.test(f)) continue;
  const size = gzipSync(readFileSync(join(dir, f))).length;
  if (f.startsWith('catalog-')) catalog += size;
  else app += size;
}
const line = (name, size, budget) =>
  `${size > budget * KB ? 'WAARSCHUWING' : 'OK'}: ${name} ${(size / KB).toFixed(1)} kB gzip (budget ${budget} kB)`;
console.log(line('JS+CSS', app, 150));
console.log(`lettertype: ${(font / KB).toFixed(1)} kB (woff2)`);
// Stricter than §5.4 (which names JS+CSS): the font is part of the first load too.
console.log(line('JS+CSS+lettertype', app + font, 150));
console.log(line('catalogus', catalog, 300));
