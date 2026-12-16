// Step 2: the Dutch texts per code, compared with the examples in S4 (schermontwerpen v3).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { check, warnings } from '../../src/core/check/check';
import { DEFAULT_ROOM } from '../../src/core/model/rules';
import { equipmentLine, findingAtSegment, findingsHeader, findingSummary, mmss, T, X } from '../../src/ui/texts.nl';
import { fixture, training, withDuration, withExercise } from './helpers';

const cat = fixture();
const base = training(['fx-alfa', 'fx-charlie', 'fx-hotel', 'fx-india']);

describe('S4-T1 example A (5 children, ontwerp v6: W3 instead of W1; the warning sign is an icon, K37)', () => {
  let t = withExercise(base, 'block3', 'fx-delta');
  t = withDuration(t, 'block2', 720);
  t = withDuration(t, 'match', 720);
  const w = warnings(check(t, DEFAULT_ROOM, 5, cat));
  it('summary lines are word for word as in S4', () => {
    expect(findingsHeader(w.length)).toBe('2 afwijkingen.'); // block 2 at 12:00: no message (W-05, B172)
    expect(w.map(findingSummary)).toEqual([
      'Blok 3: voor 6–8 kinderen, je hebt er 5',
      'Partij: 12:00 min (eis: partij ≥ 15 min)',
    ]);
  });
  it('lines at the segment are word for word as in S4', () => {
    expect(w.map(findingAtSegment)).toEqual([
      'Voor 6–8 kinderen, je hebt er 5',
      'Korter dan 15 min (eis: partij ≥ 15 min)',
    ]);
  });
});

describe('S4-T2 example B (8 children, W7 at the match)', () => {
  const w = warnings(check(base, DEFAULT_ROOM, 8, cat));
  it('as in S4', () => {
    expect(findingsHeader(w.length)).toBe('1 afwijking.');
    expect(findingSummary(w[0])).toBe(
      'Partijveld 40 x 20 m past niet in je ruimte van 25 x 34 m (eis: past in je ruimte)',
    );
    expect(findingAtSegment(w[0])).toBe('Veld 40 x 20 m past niet in 25 x 34 m');
  });
});

describe('info texts', () => {
  it('as in S3, S9b and S10', () => {
    const f = check(withExercise(withExercise(base, 'block1', 'fx-echo'), 'block3', 'fx-bravo'), DEFAULT_ROOM, 5, cat);
    const byCode = Object.fromEntries(f.filter((x) => x.level === 'info').map((x) => [x.code, findingAtSegment(x)]));
    expect(byCode).toEqual({
      noFieldSize: 'Bron noemt geen veldmaat, controleer zelf of het past',
      swapTip: 'Tip: laat halverwege 1 speler van team wisselen.',
      shortGames: 'Let op: de bron raadt korte potjes van ca. 3 min aan, met steeds nieuwe teams.',
    });
  });
  it('W7 at a block', () => {
    const w = warnings(check(withExercise(base, 'block2', 'fx-golf'), DEFAULT_ROOM, 6, cat));
    expect(findingSummary(w[0])).toBe(
      'Blok 2: veld 40 x 30 m past niet in je ruimte van 25 x 34 m (eis: past in je ruimte)',
    );
  });
  it('mm:ss', () => {
    expect([0, 59, 60, 600, 3420, -5].map(mmss)).toEqual(['0:00', '0:59', '1:00', '10:00', '57:00', '0:00']);
  });
});

describe('equipment line (FR-20, B93, B121)', () => {
  it('a marker pole is shown as "hoedje" and added to the cones', () => {
    expect(
      equipmentLine([
        { kind: 'ball', count: 6 },
        { kind: 'cone', count: 6 },
        { kind: 'pole', count: 4 },
      ]),
    ).toBe('6 ballen · 10 hoedjes');
  });
  it('singular and the order of first occurrence', () => {
    expect(
      equipmentLine([
        { kind: 'pole', count: 1 },
        { kind: 'miniGoal', count: 2 },
        { kind: 'bib', count: 1 },
      ]),
    ).toBe('1 hoedje · 2 mini-doeltjes · 1 hesje');
  });
});

describe('W-04 texts (ontwerp v6, B159)', () => {
  it('the block stepper line and the S2b line, also in the singular', () => {
    expect(T.blocksMeaning(4, '45 min')).toBe('3 oefeningen + partij · 45 min');
    expect(T.blocksMeaning(2, '25 min')).toBe('1 oefening + partij · 25 min');
    expect(T.blocksMeaning(1, '15 min')).toBe('alleen de partij · 15 min');
    expect(T.blocksLine(4, '45 min')).toBe('4 blokken · 45 min');
    expect(T.blocksLine(1, '15 min')).toBe('1 blok · 15 min');
  });
  it('the time bar label as in ontwerp v6', () => {
    expect(T.timeBarLabel([10, 10, 10], 15)).toBe('Verdeling van 45 minuten: blok 1 tot 3 elk 10, partij 15');
    expect(T.timeBarLabel([], 15)).toBe('Verdeling van 15 minuten: alleen de partij, 15');
    expect(T.timeBarLabel([10, 12], 15)).toBe('Verdeling van 37 minuten: blok 1 10, blok 2 12, partij 15');
  });
  it('"voorstel" is "training" in every text (B159)', () => {
    const all = JSON.stringify([T, X], (_, v: unknown) => (typeof v === 'function' ? String(v) : v));
    expect(all).not.toMatch(/voorstel/i);
    expect(all).not.toMatch(/afsluiting/i); // AC-57
  });
});

describe('W-05 (B172): the 10-minute message is gone from every text', () => {
  it('no "blok ≤ 10" and no "Meer dan 10 min" in T or X', () => {
    const all = JSON.stringify([T, X], (_, v: unknown) => (typeof v === 'function' ? String(v) : v));
    expect(all).not.toMatch(/blok ≤ 10|Meer dan 10 min/);
  });
});

describe('AC-62, B177: the help text is word for word the text of teksten-bouwfase.md §4', () => {
  // The source lives outside the repository (docs/); in CI it is not there, then this check is skipped.
  const path = new URL('../../../docs/02-ontwerp/teksten-bouwfase.md', import.meta.url);
  const md = existsSync(path) ? readFileSync(path, 'utf8') : null;
  it.skipIf(md === null)('seven topics, in order, title and text identical', () => {
    const section = md!.slice(md!.indexOf('## 4. Uitleg'));
    const quote = section
      .split('\n')
      .filter((l) => l.startsWith('> '))
      .map((l) => l.slice(2));
    const topics: { title: string; text: string }[] = [];
    for (let i = 0; i < quote.length; i++) {
      const m = /^\*\*(.+)\*\*$/.exec(quote[i]);
      if (m && m[1] !== 'Zo werkt de app') topics.push({ title: m[1], text: quote[i + 1] });
    }
    expect(topics).toEqual(T.helpTopics);
    expect(T.helpTitle).toBe('Zo werkt de app');
  });
  it('the help names no W-codes, no requirement numbers and no links (AC-63)', () => {
    const all = JSON.stringify(T.helpTopics);
    expect(all).not.toMatch(/\bW\d\b|\b(FR|AC|NFR|B)-?\d{2}\b|https?:|www\./);
  });
});
