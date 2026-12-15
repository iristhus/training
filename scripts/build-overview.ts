// Catalog overview page for the approval by the client (C6; bouwplan §4.1-5, architectuur §2.4).
// npm run build:overview -- <catalog path> <output .html>
// Writes ONE standalone HTML file: no scripts, no external files, sketches inline (validated SVG).
// The output for concepts belongs outside the repository (B89, B91); this script holds no content.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadCatalog } from './lib/load-catalog';
import { validateCatalog } from './lib/validate-catalog';
import type { Exercise, MatchExercise } from '../src/core/model/types';
import { CHILD_COUNTS } from '../src/core/model/types';
import { equipmentLine, field, findingAtSegment } from '../src/ui/texts.nl';

const [path, out] = process.argv.slice(2);
if (!path || !out) {
  console.error('Gebruik: npm run build:overview -- <catalogus> <uitvoer.html>');
  process.exit(1);
}
const loaded = loadCatalog(path);
const { catalog, readSketch } = loaded;
const check = validateCatalog(catalog, readSketch, { count: 'reviewed', production: false });
const errors = check.problems.filter((p) => p.severity === 'error');
if (errors.length > 0) {
  console.error(`De catalogus heeft ${errors.length} fout(en); eerst check:catalog oplossen.`);
  process.exit(1);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const minutes = (sec: number | null) => (sec === null ? 'bron noemt geen duur' : `${Math.round(sec / 60)} min`);
const status = (e: Exercise | MatchExercise) =>
  [
    e.checked ? `gecontroleerd ${esc(e.checked.on)}` : null,
    e.reviewed ? `gereviewd ${esc(e.reviewed.on)}` : 'nog niet gereviewd',
    e.approved ? `goedgekeurd ${esc(e.approved.on)}` : 'nog niet goedgekeurd',
  ]
    .filter(Boolean)
    .join(' · ');
const sizes = (e: Exercise) =>
  e.fieldSizes === null
    ? esc(findingAtSegment({ level: 'info', code: 'noFieldSize', segment: 'block1' }))
    : e.fieldSizes.map(field).join(' of ');
const sketch = (p: string) => readSketch(p) ?? '';

function card(e: Exercise | MatchExercise, n: number): string {
  const isMatch = e.kind === 'match';
  const rows: [string, string][] = [
    ['Spelers', `${e.playersMin}–${e.playersMax}`],
    ['Veldmaat', isMatch ? 'per aantal kinderen, zie de tabel' : sizes(e as Exercise)],
    ['Duur volgens de bron', minutes(e.sourceDurationSeconds)],
    ['Materiaal', esc(equipmentLine(e.equipment))],
    ['Leeftijd (bron)', esc(e.ageCategory)],
    ['Bron', `<a href="${esc(e.sourceUrl)}" rel="noopener noreferrer">${esc(e.sourceUrl)}</a>`],
    ['Bron geopend op', esc(e.sourceOpenedOn)],
    ['Status', status(e)],
  ];
  const setups = isMatch
    ? `<table class="t"><tr><th>Kinderen</th><th>Teams</th><th>Veld (m)</th><th>Wisseltip</th></tr>${CHILD_COUNTS.map(
        (c) => {
          const s = (e as MatchExercise).setups.find((x) => x.childCount === c)!;
          return `<tr><td>${c}</td><td>${s.teamA} – ${s.teamB}</td><td>${s.field.length} x ${s.field.width}</td><td>${s.swapTip ? 'ja' : '–'}</td></tr>`;
        },
      ).join('')}</table>`
    : '';
  return `<section class="ex${e.active ? '' : ' inactive'}" id="${esc(e.id)}">
  <h2>${n}. ${esc(e.name)}${isMatch ? ' <span class="tag">partij</span>' : ''}${e.active ? '' : ' <span class="tag off">inactief</span>'}</h2>
  <div class="cols">
    <div class="sketch">${sketch(e.sketch)}</div>
    <div>
      <ol class="explanation">${e.explanation.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <table class="t">${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
      ${setups}
    </div>
  </div>
</section>`;
}

const css = readFileSync(new URL('../src/ui/sketch.css', import.meta.url), 'utf8');
const active = catalog.exercises.filter((e) => e.active);
const inactive = catalog.exercises.filter((e) => !e.active);
const counts = (check.counts ?? [])
  .map((c) => `<li>${c.childCount} kinderen: ${c.fitting} passend (minimum ${c.minimum})</li>`)
  .join('');
const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Catalogus-overzicht voor goedkeuring (C6)</title>
<style>
body { font-family: system-ui, Roboto, Arial, sans-serif; color: #111; background: #f4f5f2; margin: 0; }
main { max-width: 1000px; margin: 0 auto; padding: 16px; }
h1 { font-size: 24px; margin: 0 0 4px; }
.meta { color: #3d3d3d; font-size: 14px; }
.ex { background: #fff; border: 1px solid #bbb; border-radius: 8px; padding: 12px 14px; margin: 14px 0; break-inside: avoid; }
.ex.inactive { opacity: 0.7; border-style: dashed; }
.ex h2 { font-size: 20px; margin: 0 0 8px; }
.cols { display: grid; grid-template-columns: minmax(0, 340px) 1fr; gap: 16px; align-items: start; }
@media (max-width: 700px) { .cols { grid-template-columns: 1fr; } }
.sketch svg { width: 100%; height: auto; display: block; }
.explanation { margin: 0 0 8px; padding-left: 20px; }
.t { border-collapse: collapse; width: 100%; font-size: 14px; margin: 6px 0; }
.t th, .t td { border-bottom: 1px solid #ddd; padding: 4px 6px; text-align: left; vertical-align: top; }
.t th { width: 170px; color: #3d3d3d; font-weight: 600; }
a { color: #0a4ba8; word-break: break-all; }
.tag { font-size: 12px; background: #fbe3c8; border-radius: 4px; padding: 2px 6px; vertical-align: middle; }
.tag.off { background: #ececec; }
${css}
.sprite { position: absolute; width: 0; height: 0; overflow: hidden; }
.sketch { max-width: 340px; }
</style>
</head>
<body>
<!-- the shared sketch patterns of the app (index.html, stijl-kalklijn.md §5.3), so the overview shows the
     sketches as in the app: grass with mow stripes, goals with a net -->
<svg class="sprite" aria-hidden="true" focusable="false"><defs>
<pattern id="sk-mow" width="40" height="40" patternUnits="userSpaceOnUse"><rect class="sk-mow-a" width="40" height="40"/><rect class="sk-mow-b" x="20" width="20" height="40"/></pattern>
<pattern id="sk-net" width="4" height="4" patternUnits="userSpaceOnUse"><path class="sk-net" d="M0 0H4M0 0V4"/></pattern>
</defs></svg>
<main>
<h1>Catalogus-overzicht voor goedkeuring (C6)</h1>
<p class="meta">Catalogus ${esc(catalog.version)} · ${active.length} actieve oefeningen + de partij${inactive.length ? ` · ${inactive.length} inactief` : ''} · gemaakt ${new Date().toISOString().slice(0, 10)} · alleen lokaal, niet gepubliceerd.</p>
<p class="meta">Per oefening: naam, schets, uitleg, materiaal, spelersbereik, veldmaat, duur en bronlink. Materiaal zoals de app het op de spiekbrief toont (een pion als markering telt als hoedje, B121).</p>
<p class="meta">Telling per aantal kinderen bij 25 x 34 m (AC-50, gereviewde oefeningen):</p>
<ul class="meta">${counts}</ul>
${[catalog.match, ...active, ...inactive].map((e, i) => card(e, i + 1)).join('\n')}
</main>
</body>
</html>
`;
writeFileSync(out, html);
console.log(`Geschreven: ${out} (${active.length} actief, ${inactive.length} inactief, plus de partij)`);
