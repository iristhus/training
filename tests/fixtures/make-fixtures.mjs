// Generates the fixture catalogs (invented test data, bouwplan step 1). Never published as the app.
// Names and source IDs are made up; the IDs 999xxxx are not real exercises.
// Run: node tests/fixtures/make-fixtures.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const roles = {
  checked: { by: 'fixture', on: '2026-12-15', b15_2: true, b15_4: true },
  reviewed: { by: 'fixture', on: '2026-12-15' },
  approved: { by: 'fixture', on: '2026-12-15' },
};
let n = 0;
const ex = (id, name, min, max, fieldSizes, extra = {}) => ({
  id,
  name,
  kind: 'exercise',
  sourceUrl: `https://rinus.knvb.nl/exercise/id/${9990001 + n++}`,
  ageCategory: 'O7 (fixture)',
  playersMin: min,
  playersMax: max,
  equipment: [
    { kind: 'ball', count: 8 },
    { kind: 'cone', count: 6 },
  ],
  fieldSizes,
  sourceDurationSeconds: 600,
  explanation: ['Testzin een.', 'Testzin twee.'],
  sketch: 'sketches/fixture-exercise.svg',
  sourceOpenedOn: '2026-12-15',
  ...roles,
  active: true,
  ...extra,
});
const match = {
  id: 'fx-match',
  name: 'Testpartij',
  kind: 'match',
  sourceUrl: 'https://rinus.knvb.nl/exercise/id/9990999',
  ageCategory: 'O7 (fixture)',
  playersMin: 4,
  playersMax: 8,
  equipment: [
    { kind: 'ball', count: 4 },
    { kind: 'miniGoal', count: 2 },
    { kind: 'bib', count: 6 },
    { kind: 'cone', count: 10 },
  ],
  sourceDurationSeconds: 600,
  explanation: ['Twee teams spelen op twee doeltjes.', 'De trainer speelt niet mee.'],
  sketch: 'sketches/fixture-match.svg',
  sourceOpenedOn: '2026-12-15',
  ...roles,
  active: true,
  // FR-08, B39: the setup per number of children is requirement data.
  setups: [
    { childCount: 4, teamA: 2, teamB: 2, field: { length: 20, width: 10 }, swapTip: false },
    { childCount: 5, teamA: 3, teamB: 2, field: { length: 30, width: 15 }, swapTip: true },
    { childCount: 6, teamA: 3, teamB: 3, field: { length: 30, width: 15 }, swapTip: false },
    { childCount: 7, teamA: 4, teamB: 3, field: { length: 30, width: 15 }, swapTip: true },
    { childCount: 8, teamA: 4, teamB: 4, field: { length: 40, width: 20 }, swapTip: false },
  ],
};

const base = [
  ex('fx-alfa', 'Testvorm Alfa', 4, 8, [{ length: 15, width: 15 }]),
  ex('fx-bravo', 'Testvorm Bravo (zonder veldmaat)', 4, 8, null),
  ex('fx-charlie', 'Testvorm Charlie (twee maten)', 4, 8, [
    { length: 20, width: 15 },
    { length: 20, width: 12 },
  ]),
  ex('fx-delta', 'Testvorm Delta (vanaf 6)', 6, 8, [{ length: 20, width: 20 }]),
  ex('fx-echo', 'Testvorm Echo (bron 15 min)', 4, 8, [{ length: 30, width: 20 }], { sourceDurationSeconds: 900 }),
  ex('fx-foxtrot', 'Testvorm Foxtrot (tot 6)', 4, 6, [{ length: 12, width: 10 }]),
  ex('fx-golf', 'Testvorm Golf (groot veld)', 5, 8, [{ length: 40, width: 30 }]),
  ex('fx-hotel', 'Testvorm Hotel (pion als markering)', 4, 8, [{ length: 10, width: 10 }], {
    equipment: [
      { kind: 'ball', count: 6 },
      { kind: 'pole', count: 4, markerOnly: true },
    ],
  }),
  // W-02 (B139): a fourth form that fits every number, so a training has 4 different blocks.
  ex('fx-india', 'Testvorm India', 4, 8, [{ length: 18, width: 12 }]),
];

const write = (file, exercises, version) =>
  writeFileSync(here(file), JSON.stringify({ version, exercises, match }, null, 2) + '\n');

// 6–8 forms: without field size, several variants, source > 10 min, minimum of 6 players.
write('catalog.json', base, 'fixture-1');

// AC-45: every form has a field size, so a too small room leaves nothing.
write(
  'catalog-all-sized.json',
  base.map((e) => (e.fieldSizes === null ? { ...e, fieldSizes: [{ length: 18, width: 14 }] } : e)),
  'fixture-all-sized-1',
);

// AC-49 (FR-07a, B82): no form fits 4 children; the real catalog rules this out (AC-50).
write(
  'catalog-count-gap.json',
  base.map((e) => ({ ...e, playersMin: Math.max(e.playersMin, 5) })),
  'fixture-count-gap-1',
);

// AC-50: too few fitting forms per number of children (count test via the validator).
write('catalog-count-low.json', base.slice(0, 3), 'fixture-count-low-1');

// AC-48 (B81): a pole that is no marker, 3 mini goals, and an unknown equipment kind.
write(
  'catalog-broken-equipment.json',
  [
    ex('fx-broken-pole', 'Kapot: pion geen markering', 4, 8, null, { equipment: [{ kind: 'pole', count: 4 }] }),
    ex('fx-broken-goals', 'Kapot: 3 mini-doeltjes', 4, 8, null, { equipment: [{ kind: 'miniGoal', count: 3 }] }),
    ex('fx-broken-kind', 'Kapot: onbekend materiaal', 4, 8, null, { equipment: [{ kind: 'ladder', count: 1 }] }),
  ],
  'fixture-broken-1',
);
