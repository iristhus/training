// Generates spike/payload.json: a deterministic file of about 150 kB gzip, the JS+CSS
// performance budget of architectuur §5.4, so the spike's load time says something about the app.
// Run: node spike/make-payload.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let seed = 20261215;
const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
const items = [];
for (let i = 0; i < 1900; i++) {
  let s = '';
  for (let j = 0; j < 16; j++) s += next().toString(16).padStart(8, '0');
  items.push({ i, s });
}
const out = fileURLToPath(new URL('./payload.json', import.meta.url));
writeFileSync(out, JSON.stringify({ note: 'Spike-testdata, geen inhoud', items }));
