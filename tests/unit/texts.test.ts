// Step 2: the Dutch texts per code, compared with the examples in S4 (schermontwerpen v3).
import { describe, expect, it } from 'vitest';
import { check, warnings } from '../../src/core/check/check';
import { DEFAULT_ROOM } from '../../src/core/model/rules';
import { equipmentLine, findingAtSegment, findingsHeader, findingSummary, mmss } from '../../src/ui/texts.nl';
import { fixture, training, withDuration, withExercise } from './helpers';

const cat = fixture();
const base = training(['fx-alfa', 'fx-charlie', 'fx-hotel']);

describe('S4-T1 example A (5 children)', () => {
  let t = withExercise(base, 'block3', 'fx-delta');
  t = withDuration(withDuration(t, 'block2', 720), 'drinkBreak', 0);
  const w = warnings(check(t, DEFAULT_ROOM, 5, cat));
  it('summary lines are word for word as in S4', () => {
    expect(findingsHeader(w.length)).toBe('⚠ 4 afwijkingen.');
    expect(w.map(findingSummary)).toEqual([
      'Totaal 57:00 min (eis: 60 min)',
      'Geen drinkpauze (eis: drinkpauze)',
      'Blok 2: 12:00 min (eis: blok ≤ 10 min)',
      'Blok 3: voor 6–8 kinderen, je hebt er 5',
    ]);
  });
  it('lines at the segment are word for word as in S4', () => {
    expect(w.slice(1).map(findingAtSegment)).toEqual([
      '⚠ Geen drinkpauze (eis: drinkpauze)',
      '⚠ Meer dan 10 min (eis: blok ≤ 10 min)',
      '⚠ Voor 6–8 kinderen, je hebt er 5',
    ]);
  });
});

describe('S4-T2 example B (8 children, W7 at the match)', () => {
  const w = warnings(check(base, DEFAULT_ROOM, 8, cat));
  it('as in S4', () => {
    expect(findingsHeader(w.length)).toBe('⚠ 1 afwijking.');
    expect(findingSummary(w[0])).toBe(
      'Partijveld 40 x 20 m past niet in je ruimte van 25 x 34 m (eis: past in je ruimte)',
    );
    expect(findingAtSegment(w[0])).toBe('⚠ Veld 40 x 20 m past niet in 25 x 34 m');
  });
});

describe('info texts', () => {
  it('as in S3, S9b and S10', () => {
    const f = check(withExercise(withExercise(base, 'block1', 'fx-echo'), 'block3', 'fx-bravo'), DEFAULT_ROOM, 5, cat);
    const byCode = Object.fromEntries(f.filter((x) => x.level === 'info').map((x) => [x.code, findingAtSegment(x)]));
    expect(byCode).toEqual({
      sourceDuration: 'Bron noemt 15 min, hier korter gepland',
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
