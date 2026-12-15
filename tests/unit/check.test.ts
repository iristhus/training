// Step 2: check W1, W2, W4, W5, W7 and info (FR-13, FR-14, FR-08, FR-11, B52, B75).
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
const base = training(['fx-alfa', 'fx-charlie', 'fx-hotel']);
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

describe('W1 (H1, AC-14): total is not 60:00', () => {
  it('60:00 gives no W1', () => expect(codes()).not.toContain('W1'));
  it('59:00 gives W1 with the real total', () => {
    const f = check(withDuration(base, 'closing', 180), room, 6, cat);
    expect(f).toContainEqual({ level: 'warning', code: 'W1', segment: null, totalSeconds: 3540 });
  });
  it('61:00 gives W1', () => {
    const f = check(withDuration(base, 'closing', 300), room, 6, cat);
    expect(f).toContainEqual({ level: 'warning', code: 'W1', segment: null, totalSeconds: 3660 });
  });
  it('restoring 60:00 removes W1 (AC-14)', () => {
    const t = withDuration(withDuration(base, 'closing', 180), 'closing', 240);
    expect(codes(t)).toEqual([]);
  });
});

describe('W2 (B08, AC-15): no drink break', () => {
  it('0 min gives W2', () => expect(codes(withDuration(base, 'drinkBreak', 0))).toContain('W2'));
  it('1 min gives no W2', () => expect(codes(withDuration(base, 'drinkBreak', 60))).not.toContain('W2'));
  it('W2 is at the drink break segment', () => {
    const f = check(withDuration(base, 'drinkBreak', 0), room, 6, cat);
    expect(findingsFor(f, 'drinkBreak').map((x) => x.code)).toEqual(['W2']);
  });
});

describe('W4 (B15-1, AC-17): block longer than 10:00', () => {
  it('10:00 gives no W4', () => expect(codes()).not.toContain('W4'));
  it('11:00 gives W4 with block and duration', () => {
    const f = check(withDuration(base, 'block2', 660), room, 6, cat);
    expect(f).toContainEqual({ level: 'warning', code: 'W4', segment: 'block2', durationSeconds: 660 });
  });
  it.each(['block1', 'block3'] as const)('also for %s', (k) => {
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
  it('source duration longer than planned (FR-11, AC-28), boundary at equal', () => {
    const t = withExercise(base, 'block1', 'fx-echo'); // source 15 min
    expect(check(t, room, 6, cat)).toContainEqual({
      level: 'info',
      code: 'sourceDuration',
      segment: 'block1',
      sourceSeconds: 900,
      plannedSeconds: 600,
    });
    expect(infoCodes(withDuration(t, 'block1', 900))).not.toContain('sourceDuration');
    expect(infoCodes(base)).not.toContain('sourceDuration'); // source 10 min, planned 10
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

describe('AC-44: the match stays 15:00 when other segments change', () => {
  it('changing other durations gives W1, not a different match', () => {
    const t = withDuration(base, 'block1', 300);
    expect(t.segments.match.durationSeconds).toBe(900);
    expect(codes(t)).toEqual(['W1']);
  });
});

describe('S4 example A: 5 children, W1 57:00, W2, W4 at block 2, W5 at block 3', () => {
  it('gives exactly these four warnings in the S4 order', () => {
    let t = withExercise(base, 'block3', 'fx-delta');
    t = withDuration(t, 'block2', 720);
    t = withDuration(t, 'drinkBreak', 0);
    const w = warnings(check(t, room, 5, cat));
    expect(w.map((f) => [f.code, f.segment])).toEqual([
      ['W1', null],
      ['W2', 'drinkBreak'],
      ['W4', 'block2'],
      ['W5', 'block3'],
    ]);
    expect(w[0]).toMatchObject({ totalSeconds: 3420 });
  });
});

describe('matchSetup', () => {
  it('throws when a setup is missing', () => {
    expect(() => matchSetup({ ...cat.match, setups: [] }, 6)).toThrow();
  });
});
