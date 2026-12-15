// Validation script (bouwplan step 1): per rule a good and a broken case.
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../../scripts/lib/load-catalog';
import { checkSvg, validateCatalog, type ValidateOptions } from '../../scripts/lib/validate-catalog';
import type { Catalog, Exercise } from '../../src/core/model/types';

const FIX = 'tests/fixtures/';
const noCount: ValidateOptions = { count: 'none', production: false };
const errors = (c: Catalog, read: (p: string) => string | null, o: ValidateOptions = noCount) =>
  validateCatalog(c, read, o)
    .problems.filter((p) => p.severity === 'error')
    .map((p) => p.message);

function good() {
  const loaded = loadCatalog(FIX + 'catalog.json');
  return { catalog: structuredClone(loaded.catalog), read: loaded.readSketch };
}
function withFirst(mutate: (e: Exercise) => void) {
  const g = good();
  mutate(g.catalog.exercises[0]);
  return errors(g.catalog, g.read);
}

describe('validation script: good catalog', () => {
  it('the fixture catalog has no errors', () => {
    const { catalog, read } = good();
    expect(errors(catalog, read)).toEqual([]);
  });
});

describe('source domain (NFR-04, AC-05)', () => {
  it('rejects a non-KNVB host', () => {
    expect(withFirst((e) => (e.sourceUrl = 'https://example.com/x'))).toEqual([
      expect.stringContaining('niet op een KNVB-domein'),
    ]);
  });
  it('rejects http', () => {
    expect(withFirst((e) => (e.sourceUrl = 'http://rinus.knvb.nl/exercise/id/1'))).toEqual([
      expect.stringContaining('geen https'),
    ]);
  });
  it('rejects an invalid URL', () => {
    expect(withFirst((e) => (e.sourceUrl = 'geen url'))).toEqual([expect.stringContaining('geen geldige URL')]);
  });
  it('accepts knvb.nl and www.knvb.nl', () => {
    expect(withFirst((e) => (e.sourceUrl = 'https://www.knvb.nl/node/1'))).toEqual([]);
    expect(withFirst((e) => (e.sourceUrl = 'https://knvb.nl/node/1'))).toEqual([]);
  });
});

describe('explanation 1–3 sentences (AC-13)', () => {
  it('rejects 0 and 4 sentences, accepts 1 and 3', () => {
    expect(withFirst((e) => (e.explanation = []))).toHaveLength(1);
    expect(withFirst((e) => (e.explanation = ['a.', 'b.', 'c.', 'd.']))).toHaveLength(1);
    expect(withFirst((e) => (e.explanation = ['a.']))).toEqual([]);
    expect(withFirst((e) => (e.explanation = ['a.', 'b.', 'c.']))).toEqual([]);
  });
  it('rejects an empty sentence', () => {
    expect(withFirst((e) => (e.explanation = ['a.', ' ']))).toEqual([expect.stringContaining('lege zin')]);
  });
});

describe('sketch exists (AC-08)', () => {
  it('rejects a missing sketch', () => {
    expect(withFirst((e) => (e.sketch = 'sketches/bestaat-niet.svg'))).toEqual([
      expect.stringContaining('schets niet gevonden'),
    ]);
  });
  it('rejects a sketch outside the catalog directory', () => {
    expect(withFirst((e) => (e.sketch = '../../package.json'))).toEqual([
      expect.stringContaining('schets niet gevonden'),
    ]);
  });
});

describe('min <= max (FR-07a)', () => {
  it('rejects min > max and non-integers', () => {
    expect(withFirst((e) => ((e.playersMin = 8), (e.playersMax = 4)))).toEqual([
      expect.stringContaining('> spelersMax'),
    ]);
    expect(withFirst((e) => (e.playersMin = 0))).toHaveLength(1);
  });
});

describe('equipment rule (B81, AC-48)', () => {
  it('the broken fixture fails on exactly the three cases', () => {
    const l = loadCatalog(FIX + 'catalog-broken-equipment.json');
    const msgs = errors(l.catalog, l.readSketch);
    expect(msgs).toHaveLength(3);
    expect(msgs).toEqual(
      expect.arrayContaining([
        expect.stringContaining('pion die geen markering is'),
        expect.stringContaining('3 mini-doeltjes'),
        expect.stringContaining('onbekende materiaalsoort: ladder'),
      ]),
    );
  });
  it('accepts a pole that is only a marker, and 2 mini goals', () => {
    expect(
      withFirst(
        (e) =>
          (e.equipment = [
            { kind: 'pole', count: 4, markerOnly: true },
            { kind: 'miniGoal', count: 2 },
          ]),
      ),
    ).toEqual([]);
  });
  it('rejects markerOnly on something else than a pole', () => {
    expect(withFirst((e) => (e.equipment = [{ kind: 'cone', count: 4, markerOnly: true }]))).toHaveLength(1);
  });
  it('rejects mini goals summed over lines', () => {
    expect(
      withFirst(
        (e) =>
          (e.equipment = [
            { kind: 'miniGoal', count: 2 },
            { kind: 'miniGoal', count: 1 },
          ]),
      ),
    ).toHaveLength(1);
  });
});

describe('roles (B27)', () => {
  it('rejects a missing b15_4 check', () => {
    expect(withFirst((e) => (e.checked = { ...e.checked, b15_4: false }))).toHaveLength(1);
  });
  it('production mode reports unapproved forms as not shipped', () => {
    const { catalog, read } = good();
    delete catalog.exercises[0].approved;
    const p = validateCatalog(catalog, read, { count: 'none', production: true }).problems;
    expect(p).toEqual([expect.objectContaining({ severity: 'info' })]);
  });
});

describe('kind (B28, B111)', () => {
  it('a form in exercises with kind "match" fails, with the B111 message', () => {
    expect(withFirst((e) => (e.kind = 'match'))).toEqual([
      expect.stringContaining('een partijvorm als oefenblok is kind exercise'),
    ]);
  });
  it('an unknown kind in exercises fails', () => {
    expect(withFirst((e) => ((e as { kind: string }).kind = 'partijvorm'))).toHaveLength(1);
  });
  it('the closing match must be kind "match"', () => {
    const { catalog, read } = good();
    (catalog.match as { kind: string }).kind = 'exercise';
    expect(errors(catalog, read)).toEqual([expect.stringContaining('moet "match" zijn')]);
  });
  it('the fixture catalog (all exercise, match = match) passes', () => {
    const { catalog, read } = good();
    expect(catalog.exercises.every((e) => e.kind === 'exercise')).toBe(true);
    expect(errors(catalog, read)).toEqual([]);
  });
});

describe('match setup 4–8 (FR-08)', () => {
  it('rejects a missing and a wrongly summed setup', () => {
    const { catalog, read } = good();
    catalog.match.setups = catalog.match.setups.filter((s) => s.childCount !== 7);
    catalog.match.setups[0] = { ...catalog.match.setups[0], teamA: 3 };
    expect(errors(catalog, read)).toHaveLength(2);
  });
});

describe('SVG safety (§2.4)', () => {
  const ok = '<svg viewBox="0 0 1 1"><rect class="field"/><use href="#a"/><path fill="url(#g)"/></svg>';
  it('accepts a safe sketch', () => expect(checkSvg(ok)).toEqual([]));
  it.each([
    ['<svg><script>x</script></svg>', '<script>'],
    ['<svg><style>.a{}</style></svg>', '<style>'],
    ['<svg><rect style="fill:red"/></svg>', 'style-attribuut'],
    ['<svg><rect onclick="x()"/></svg>', 'on*-attribuut'],
    ['<svg><image href="https://x/y.png"/></svg>', 'niet toegestaan element'],
    ['<svg><use href="https://x/y.svg#a"/></svg>', 'externe verwijzing'],
    ['<svg><path fill="url(https://x)"/></svg>', 'externe url()'],
    ['<svg><a href="javascript:x"/></svg>', 'javascript:'],
    ['<svg><rect class="fancy"/></svg>', 'onbekende klasse'],
    ['<div></div>', 'begint niet met <svg>'],
  ])('rejects %s', (svg, msg) => {
    expect(checkSvg(svg).join(' | ')).toContain(msg);
  });
});

describe('count per number of children (AC-50, B82, B93, B141)', () => {
  const count = (c: Catalog, read: (p: string) => string | null) =>
    validateCatalog(c, read, { count: 'reviewed', production: false });

  it('counts per number at 25 x 34 m; a form without field size counts', () => {
    const { catalog, read } = good();
    const { counts } = count(catalog, read);
    // alfa, bravo (no size), charlie, delta (6–8), echo, foxtrot (4–6), hotel, india fit; golf (40x30) does not.
    expect(counts?.map((c) => c.fitting)).toEqual([7, 7, 8, 7, 7]);
  });

  it('B141: 3 per number is now below the minimum everywhere (4 for 4, 7, 8; 6 for 5, 6)', () => {
    const l = loadCatalog(FIX + 'catalog-count-low.json');
    // alfa, bravo, charlie: 3 for every number.
    const { problems, counts } = count(l.catalog, l.readSketch);
    expect(counts?.map((c) => c.fitting)).toEqual([3, 3, 3, 3, 3]);
    expect(counts?.map((c) => c.minimum)).toEqual([4, 6, 6, 4, 4]);
    const warnings = problems.filter((p) => p.severity === 'warning').map((p) => p.where);
    expect(warnings).toEqual(['4 kinderen', '5 kinderen', '6 kinderen', '7 kinderen', '8 kinderen']);
    expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
  });

  it('B141 boundaries: exactly 6 (5, 6) and 4 (4, 7, 8) give no warning; 5 and 3 do', () => {
    const { catalog, read } = good();
    const fitAll = (id: string) => ({ ...catalog.exercises[0], id, playersMin: 4, playersMax: 8 });
    const forFiveSix = (id: string) => ({ ...catalog.exercises[0], id, playersMin: 5, playersMax: 6 });
    const make = (exercises: Exercise[]) => count({ ...catalog, exercises }, read);
    const exact = make([fitAll('a'), fitAll('b'), fitAll('c'), fitAll('g'), forFiveSix('d'), forFiveSix('e')]);
    expect(exact.counts?.map((c) => c.fitting)).toEqual([4, 6, 6, 4, 4]);
    expect(exact.problems.filter((p) => p.severity !== 'info')).toEqual([]);
    const below = make([fitAll('a'), fitAll('b'), fitAll('c'), forFiveSix('d'), forFiveSix('e')]);
    expect(below.counts?.map((c) => c.fitting)).toEqual([3, 5, 5, 3, 3]);
    expect(below.problems.filter((p) => p.severity === 'warning').map((p) => p.where)).toEqual([
      '4 kinderen',
      '5 kinderen',
      '6 kinderen',
      '7 kinderen',
      '8 kinderen',
    ]);
    expect(below.problems.filter((p) => p.severity === 'error')).toEqual([]);
  });

  it('0 fitting forms fails the build', () => {
    const l = loadCatalog(FIX + 'catalog-count-gap.json');
    const { problems } = count(l.catalog, l.readSketch);
    expect(problems.filter((p) => p.severity === 'error').map((p) => p.where)).toEqual(['4 kinderen']);
  });

  it("'approved' counts only approved forms; inactive forms never count", () => {
    const { catalog, read } = good();
    for (const e of catalog.exercises) delete e.approved;
    catalog.exercises[0].approved = { by: 'x', on: '2026-12-15' };
    const approved = validateCatalog(catalog, read, { count: 'approved', production: false }).counts;
    expect(approved?.map((c) => c.fitting)).toEqual([1, 1, 1, 1, 1]);
    catalog.exercises[0].active = false;
    const none = validateCatalog(catalog, read, { count: 'approved', production: false }).counts;
    expect(none?.map((c) => c.fitting)).toEqual([0, 0, 0, 0, 0]);
  });

  it('a duplicate id counts once', () => {
    const { catalog, read } = good();
    catalog.exercises.push({ ...catalog.exercises[0] });
    const r = count(catalog, read);
    expect(r.counts?.[0].fitting).toBe(7);
    expect(r.problems.some((p) => p.message.includes('twee keer'))).toBe(true);
  });
});
