// npm run check:catalog -- [path] [--count=reviewed|approved|none] [--mode=production]
// Validates a catalog (architectuur §2.4). Default path: catalog/. Exit code 1 on any error.
// The path may point outside the repository, e.g. ../catalogus-concepten (B89, bouwplan §4.1).
import { isFixtureCatalog, loadCatalog } from './lib/load-catalog';
import { validateCatalog, type CountStatus } from './lib/validate-catalog';

const args = process.argv.slice(2);
const path = args.find((a) => !a.startsWith('--')) ?? 'catalog';
const countArg = args.find((a) => a.startsWith('--count='))?.slice('--count='.length);
const production = args.includes('--mode=production');

let loaded;
try {
  loaded = loadCatalog(path);
} catch (e) {
  console.error(`FOUT: ${(e as Error).message}`);
  process.exit(1);
}

const fixture = isFixtureCatalog(loaded.file);
const count: CountStatus = fixture ? 'none' : ((countArg as CountStatus | undefined) ?? 'approved');
if (!['reviewed', 'approved', 'none'].includes(count)) {
  console.error(`FOUT: onbekende --count=${count}`);
  process.exit(1);
}

const { problems, counts } = validateCatalog(loaded.catalog, loaded.readSketch, { count, production });

console.log(`Catalogus: ${loaded.file}`);
console.log(`Versie: ${loaded.catalog.version}; ${loaded.catalog.exercises?.length ?? 0} oefenvormen + partij`);
if (fixture) console.log('Fixture-catalogus: telling per aantal kinderen overgeslagen.');
if (counts) {
  console.log(`Telling bij 25 x 34 m, status ${count} (AC-50, B82):`);
  for (const c of counts) console.log(`  ${c.childCount} kinderen: ${c.fitting} passend (minimum ${c.minimum})`);
}
for (const p of problems) console.log(`${p.severity.toUpperCase()}: ${p.where}: ${p.message}`);
const errors = problems.filter((p) => p.severity === 'error').length;
const warnings = problems.filter((p) => p.severity === 'warning').length;
console.log(`${errors} fout(en), ${warnings} waarschuwing(en).`);
process.exit(errors > 0 ? 1 : 0);
