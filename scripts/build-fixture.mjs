// npm run build:fixture -- <fixture.json>
// Production build (with CSP) on a fixture catalog, into dist-fixture/<name>/. Skips the count of
// the validation script (bouwplan step 1). Never published as the production version of the app.
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';

const fixture = process.argv[2] ?? 'tests/fixtures/catalog.json';
const name = basename(fixture, '.json');
const outDir = `dist-fixture/${name}`;
const run = (cmd, args, env = {}) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });

run('npx', ['tsx', 'scripts/check-catalog.ts', fixture, '--mode=production']);
run('npx', ['vite', 'build'], { CATALOG: fixture, OUT_DIR: outDir });
run('node', ['scripts/check-bundle-size.mjs', outDir]);
