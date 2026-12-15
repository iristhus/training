// Check W3, W4, W5, W7 and info (FR-13, FR-14, FR-08, B52), since W-04 (B160–B162): W1 lapsed, W3 back.
// Per code a positive case, a negative case and the boundary value (bouwplan step 2).
import { describe, expect, it } from 'vitest';
import {
  check,
  exerciseWarnings,
  findingsFor,
  fitsWithoutWarning,
  matchSetup,
  warnings,
} from '../../src/core/check/check';
import { DEFAULT_ROOM } from '../../src/core/model/rules';
import { CHILD_COUNTS, type ChildCount } from '../../src/core/model/types';
import { fixture, training, withDuration, withExercise } from './helpers';

const cat = fixture();
const room = DEFAULT_ROOM; // 34 x 25
const rotated = { length: 25, width: 34 };
const base = training(['fx-alfa', 'fx-charlie', 'fx-hotel', 'fx-india']);
const codes = (t = base, count: ChildCount = 6, r = room) => warnings(check(t, r, count, cat)).map((f) => f.code);
const infoCodes = (t = base, count: ChildCount = 6, r = room) =>
  check(t, r, count, cat)
    .filter((f) => f.level === 'info')
    .map((f) => f.code);

describe('AC-19: a training without deviations has no warning', () => {
  it.each([4, 5, 6, 7] as ChildCount[])('standard training, %i children, 25 x 34 m', (n) => {
    expect(codes(base, n)).toEqual([]);
  });
});

describe('W1 lapsed (B160, AC-01): a changed total gives no warning', () => {
  it('any total, shorter or longer, gives no warning about the total', () => {
    for (const s of [0, 300, 540]) expect(codes(withDuration(base, 'block1', s))).toEqual([]);
    expect(check(base, room, 6, cat).map((f) => f.code)).not.toContain('W1');
  });
  it('W2 fell away with W-02 (B139): no drink break', () => {
    expect(check(base, room, 6, cat).map((f) => f.code)).not.toContain('W2');
  });
});

describe('W3 (H3, B162, AC-56): the match shorter than 15:00', () => {
  it('15:00 gives no W3', () => expect(codes()).not.toContain('W3'));
  it('14:00 gives W3 with the duration; starting stays possible (it is a warning)', () => {
    const f = check(withDuration(base, 'match', 840), room, 6, cat);
    expect(f).toContainEqual({ level: 'warning', code: 'W3', segment: 'match', durationSeconds: 840 });
  });
  it('back to 15:00 removes W3', () => {
    expect(codes(withDuration(withDuration(base, 'match', 840), 'match', 900))).toEqual([]);
  });
  it('20:00 gives no W3 and no W4: W4 is for exercise blocks only (AC-17, AC-56)', () => {
    expect(codes(withDuration(base, 'match', 1200))).toEqual([]);
  });
  it('also at 1 block (only the match)', () => {
    expect(codes(withDuration(training([]), 'match', 600))).toEqual(['W3']);
  });
});

describe('W4 (B15-1, AC-17): block longer than 10:00', () => {
  it('10:00 gives no W4', () => expect(codes()).not.toContain('W4'));
  it('11:00 gives W4 with block and duration', () => {
    const f = check(withDuration(base, 'block2', 660), room, 6, cat);
    expect(f).toContainEqual({ level: 'warning', code: 'W4', segment: 'block2', durationSeconds: 660 });
  });
  it.each(['block1', 'block3', 'block4'] as const)('also for %s', (k) => {
    expect(codes(withDuration(base, k, 660))).toContain('W4');
  });
});

describe('W5 (FR-07a, AC-18): number of children outside min–max', () => {
  const delta = withExercise(base, 'block3', 'fx-delta'); // 6–8
  const foxtrot = withExercise(base, 'block3', 'fx-foxtrot'); // 4–6
  it('min − 1 gives W5, with the range and the count', () => {
    expect(check(delta, room, 5, cat)).toContainEqual({
      level: 'warning',
      code: 'W5',
      segment: 'block3',
      min: 6,
      max: 8,
      count: 5,
    });
  });
  it('min gives no W5', () => expect(codes(delta, 6)).toEqual([]));
  it('max + 1 gives W5', () => expect(codes(foxtrot, 7)).toEqual(['W5']));
  it('max gives no W5', () => expect(codes(foxtrot, 6)).toEqual([]));
  it('W5 at the match when the count is outside the source range', () => {
    const narrow = { ...cat, match: { ...cat.match, playersMax: 6 } };
    expect(check(base, room, 7, narrow)).toContainEqual({
      level: 'warning',
      code: 'W5',
      segment: 'match',
      min: 4,
      max: 6,
      count: 7,
    });
  });
});

describe('W7 (FR-07c, FR-14, AC-24, AC-27): does not fit the room', () => {
  it.each([4, 5, 6] as ChildCount[])('no W7 at the match for %i children, both orientations', (n) => {
    expect(codes(base, n, room)).not.toContain('W7');
    expect(codes(base, n, rotated)).not.toContain('W7');
  });
  it('W7 at the match for 8 children (40 x 20 in 25 x 34), both orientations', () => {
    for (const r of [room, rotated]) {
      expect(check(base, r, 8, cat)).toContainEqual({
        level: 'warning',
        code: 'W7',
        segment: 'match',
        fields: [{ length: 40, width: 20 }],
        room: r,
      });
    }
  });
  it('AC-22: 7 children play 4 against 3 on 30 x 15, without W7', () => {
    expect(matchSetup(cat.match, 7)).toMatchObject({ teamA: 4, teamB: 3, field: { length: 30, width: 15 } });
    expect(codes(base, 7)).toEqual([]);
  });
  it('W7 at an exercise whose field does not fit', () => {
    const f = check(withExercise(base, 'block2', 'fx-golf'), room, 6, cat);
    expect(f).toContainEqual({
      level: 'warning',
      code: 'W7',
      segment: 'block2',
      fields: [{ length: 40, width: 30 }],
      room,
    });
  });
  it('AC-27: one fitting variant is enough, in either orientation', () => {
    const charlie = cat.exercises.find((e) => e.id === 'fx-charlie')!; // 20x15 or 20x12
    expect(exerciseWarnings(charlie, 'block1', 6, { length: 20, width: 13 })).toEqual([]); // only 20x12 fits
    expect(exerciseWarnings(charlie, 'block1', 6, { length: 13, width: 20 })).toEqual([]); // rotated
    expect(exerciseWarnings(charlie, 'block1', 6, { length: 19, width: 15 })).toHaveLength(1); // none fits
  });
  it('boundary: a field of exactly the room fits', () => {
    const golf = cat.exercises.find((e) => e.id === 'fx-golf')!;
    expect(fitsWithoutWarning(golf, 6, { length: 40, width: 30 })).toBe(true);
    expect(fitsWithoutWarning(golf, 6, { length: 39, width: 30 })).toBe(false);
  });
  it('an exercise without field size never gets W7 (B52)', () => {
    const f = check(withExercise(base, 'block1', 'fx-bravo'), { length: 1, width: 1 }, 6, cat);
    expect(findingsFor(f, 'block1').map((x) => x.code)).toEqual(['noFieldSize']);
  });
});

describe('info (R04): not a warning, not counted for AC-19', () => {
  it('short games at the match, always (FR-08, AC-23)', () => {
    for (const n of CHILD_COUNTS) expect(infoCodes(base, n)).toContain('shortGames');
  });
  it('swap tip at 5 and 7, not at 4, 6, 8 (B75, AC-21, AC-22)', () => {
    expect(CHILD_COUNTS.filter((n) => infoCodes(base, n).includes('swapTip'))).toEqual([5, 7]);
  });
  it('AC-21: the setup per number of children', () => {
    const s = (n: ChildCount) => {
      const x = matchSetup(cat.match, n);
      return `${x.teamA}-${x.teamB} ${x.field.length}x${x.field.width}`;
    };
    expect(([4, 5, 6, 8] as ChildCount[]).map(s)).toEqual(['2-2 20x10', '3-2 30x15', '3-3 30x15', '4-4 40x20']);
  });
  it('no field size (B52) at the block', () => {
    const f = check(withExercise(base, 'block2', 'fx-bravo'), room, 6, cat);
    expect(f).toContainEqual({ level: 'info', code: 'noFieldSize', segment: 'block2' });
  });
  it('FR-11 fell away (W-03, B145): no source-duration info, also when the source is longer', () => {
    const t = withExercise(base, 'block1', 'fx-echo'); // source 15 min, planned 10
    expect(infoCodes(t)).not.toContain('sourceDuration');
  });
  it('an exercise that is no longer in the catalog (architectuur §3.5)', () => {
    const gone = withExercise(base, 'block3', 'fx-bestaat-niet');
    expect(check(gone, room, 6, cat)).toContainEqual({
      level: 'info',
      code: 'notInCatalog',
      segment: 'block3',
      exerciseId: 'fx-bestaat-niet',
    });
    const inactive = {
      ...cat,
      exercises: cat.exercises.map((e) => (e.id === 'fx-hotel' ? { ...e, active: false } : e)),
    };
    expect(check(base, room, 6, inactive).map((f) => f.code)).toContain('notInCatalog');
  });
});

describe('S4 example A (ontwerp v6): 5 children, W4 at block 2, W5 at block 3, W3 at the match', () => {
  it('gives exactly these three warnings in the S4 order: the blocks, then the match', () => {
    let t = withExercise(base, 'block3', 'fx-delta');
    t = withDuration(t, 'block2', 720);
    t = withDuration(t, 'match', 720);
    const w = warnings(check(t, room, 5, cat));
    expect(w.map((f) => [f.code, f.segment])).toEqual([
      ['W4', 'block2'],
      ['W5', 'block3'],
      ['W3', 'match'],
    ]);
  });
});

describe('matchSetup', () => {
  it('throws when a setup is missing', () => {
    expect(() => matchSetup({ ...cat.match, setups: [] }, 6)).toThrow();
  });
});
