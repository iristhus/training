// Step 4: timer state() with a fake clock (architectuur §5.3; B47, B57, B75, B100, K10, K13).
import { describe, expect, it } from 'vitest';
import {
  advance,
  changeCount,
  liveEnd,
  LIVE_END_MS,
  isOver,
  next,
  pause,
  resume,
  start,
  state,
  undo,
  UNDO_MS,
} from '../../src/core/timer/timer';
import type { ActiveSession } from '../../src/core/model/types';
import { training, withDuration } from './helpers';

const T0 = Date.UTC(2026, 11, 15, 17, 0, 0); // a fixed moment; the core itself never reads the clock
const s = (sec: number) => sec * 1000;
const min = (m: number) => s(m * 60);
// 4 exercise blocks of 10 min and the match of 15: 55 min, no closing (W-04, B160)
const base = training(['fx-alfa', 'fx-charlie', 'fx-hotel', 'fx-india'], 6);
const begin = (t = base) => start(t, [], 6, T0);

describe('counting down', () => {
  it('starts in block 1 with 10:00', () => {
    expect(state(begin(), T0)).toMatchObject({
      index: 0,
      key: 'block1',
      nextKey: 'block2',
      remainingMs: min(10),
      paused: false,
      finished: false,
    });
  });
  it('counts down per second', () => {
    expect(state(begin(), T0 + s(1)).remainingMs).toBe(min(10) - s(1));
    expect(state(begin(), T0 + min(7) + s(18)).remainingMs).toBe(min(2) + s(42));
  });
  it('total remaining at the start is the sum of the blocks: 55:00 here (B160)', () => {
    expect(state(begin(), T0).totalRemainingMs).toBe(min(55));
  });
});

describe('automatically on (B47), also over several segments at once', () => {
  it('at 10:00 directly to block 2 (no changeover, B139), with the ended segment', () => {
    const a = advance(begin(), T0 + min(10));
    expect(a.ended).toEqual(['block1']);
    expect(state(a.active, T0 + min(10))).toMatchObject({ key: 'block2', remainingMs: min(10), nextKey: 'block3' });
  });
  it('catch up after being away: 3 segments passed, correct stand', () => {
    const now = T0 + min(30) + s(30); // into block 4
    const a = advance(begin(), now);
    expect(a.ended).toEqual(['block1', 'block2', 'block3']);
    expect(state(begin(), now)).toMatchObject({ key: 'block4', remainingMs: min(10) - s(30), nextKey: 'match' });
  });
  it('AC-51, AC-55, AC-57: the order is the exercise blocks, then the match; no closing, nothing else', () => {
    const keys: string[] = [];
    let a: ActiveSession = begin();
    for (let i = 0; i < 5; i++) {
      keys.push(state(a, T0).key!);
      a = next(a, T0).active;
    }
    expect(keys).toEqual(['block1', 'block2', 'block3', 'block4', 'match']);
    expect(state(a, T0).finished).toBe(true);
  });
  it('advance without a change returns the same object', () => {
    const a = begin();
    expect(advance(a, T0 + s(5)).active).toBe(a);
  });
});

describe('pause over a boundary', () => {
  it('pausing freezes the stand; resuming moves the start by the pause', () => {
    const p = pause(begin(), T0 + min(9) + s(50)); // 10 s left in block 1
    expect(state(p, T0 + min(30))).toMatchObject({ key: 'block1', remainingMs: s(10), paused: true });
    const r = resume(p, T0 + min(30));
    expect(state(r, T0 + min(30) + s(9))).toMatchObject({ key: 'block1', remainingMs: s(1) });
    expect(state(r, T0 + min(30) + s(10))).toMatchObject({ key: 'block2', remainingMs: min(10) });
  });
  it('pausing twice or resuming while running changes nothing', () => {
    const p = pause(begin(), T0 + s(5));
    expect(pause(p, T0 + s(9))).toBe(p);
    const a = begin();
    expect(resume(a, T0 + s(9))).toBe(a);
  });
  it('§5.3 case 5: a pause makes the training longer by the pause (55 + 5 min)', () => {
    const r = resume(pause(begin(), T0 + min(1)), T0 + min(6));
    expect(state(r, T0 + min(59)).finished).toBe(false);
    expect(state(r, T0 + min(60)).finished).toBe(true);
  });
});

describe('"Volgende" and undo within 5 s (K10, K13)', () => {
  it('skips the rest, counts a skipped segment', () => {
    const { active } = next(begin(), T0 + min(3));
    expect(state(active, T0 + min(3))).toMatchObject({ key: 'block2', remainingMs: min(10) });
    expect(active.skipped).toBe(1);
  });
  it('undo within 5 s restores the previous stand, as if not pressed', () => {
    const { undo: u } = next(begin(), T0 + min(3));
    const back = undo(u, T0 + min(3) + UNDO_MS)!;
    expect(back.skipped).toBe(0);
    expect(state(back, T0 + min(3) + UNDO_MS)).toMatchObject({ key: 'block1', remainingMs: min(7) - UNDO_MS });
  });
  it('undo after 5 s is no longer possible', () => {
    const { undo: u } = next(begin(), T0);
    expect(undo(u, T0 + UNDO_MS + 1)).toBeNull();
  });
  it('a paused timer stays paused in the next segment', () => {
    const { active } = next(pause(begin(), T0 + min(1)), T0 + min(2));
    expect(state(active, T0 + min(9))).toMatchObject({ key: 'block2', remainingMs: min(10), paused: true });
  });
  it('"Volgende" on the match, the last block, ends the training; again does nothing (K43)', () => {
    let a: ActiveSession = begin();
    for (let i = 0; i < 5; i++) a = next(a, T0 + s(i)).active;
    expect(state(a, T0 + s(5)).finished).toBe(true);
    expect(a.skipped).toBe(5);
    expect(next(a, T0 + s(10)).active.skipped).toBe(5);
  });
});

describe('the match: one block of 15:00, no event after 7:30 (B75, AC-04, AC-33)', () => {
  const matchStart = T0 + min(40); // after 4 blocks of 10 min (B139)
  it('15:00 at the start of the match', () => {
    expect(state(begin(), matchStart)).toMatchObject({
      key: 'match',
      durationMs: min(15),
      remainingMs: min(15),
      nextKey: null,
    });
  });
  it('nothing ends between the start and 15:00, also not at 7:30', () => {
    const atStart = advance(begin(), matchStart).active;
    for (const t of [s(1), min(7) + s(29), min(7) + s(30), min(7) + s(31), min(15) - 1]) {
      expect(advance(atStart, matchStart + t).ended).toEqual([]);
    }
    expect(advance(atStart, matchStart + min(15)).ended).toEqual(['match']);
  });
});

describe('a segment of 0 min (B100 case 6): skipped silently', () => {
  it('a block of 0 is skipped, without being reported as ended', () => {
    const t = withDuration(base, 'block2', 0);
    const a = advance(start(t, [], 6, T0), T0 + min(10) + 500);
    expect(a.ended).toEqual(['block1']);
    expect(state(a.active, T0 + min(10) + 500)).toMatchObject({ key: 'block3' });
  });
  it('"daarna" skips a segment of 0 min', () => {
    const t = withDuration(base, 'block3', 0);
    expect(state(start(t, [], 6, T0), T0 + min(13))).toMatchObject({ key: 'block2', nextKey: 'block4' });
  });
  it('"Volgende" skips a segment of 0 min too', () => {
    const t = withDuration(base, 'block2', 0);
    expect(state(next(start(t, [], 6, T0), T0).active, T0).key).toBe('block3');
  });
  it('a first segment of 0 min is skipped at the start', () => {
    const t = withDuration(base, 'block1', 0);
    expect(state(start(t, [], 6, T0), T0).key).toBe('block2');
    expect(advance(start(t, [], 6, T0), T0).ended).toEqual([]);
  });
  it('a match of 0 min: the last exercise block is the last segment that ends', () => {
    const t = withDuration(base, 'match', 0);
    const a = advance(start(t, [], 6, T0), T0 + min(40));
    expect(a.ended.at(-1)).toBe('block4');
    expect(state(a.active, T0 + min(40)).finished).toBe(true);
  });
});

describe('end of the training (case 4) and old stands (case 2)', () => {
  it('the end of the match, the last block, is reported as ended (signal, B44, B160)', () => {
    const a = advance(begin(), T0 + min(55));
    expect(a.ended.at(-1)).toBe('match');
    expect(state(a.active, T0 + min(55))).toMatchObject({ finished: true, key: null, remainingMs: 0 });
  });
  it('during the match there is no next part (DAARNA "Training klaar", K43)', () => {
    expect(state(begin(), T0 + min(41))).toMatchObject({ key: 'match', nextKey: null });
  });
  it('1 block: only the match, then finished (B162)', () => {
    const one = training([]);
    expect(state(begin(one), T0)).toMatchObject({ index: 0, key: 'match', nextKey: null });
    expect(isOver(begin(one), T0 + min(15))).toBe(true);
  });
  it('just before the end it is not over', () => {
    expect(isOver(begin(), T0 + min(55) - 1)).toBe(false);
    expect(isOver(begin(), T0 + min(55))).toBe(true);
  });
  it('a stand that is days old and running is over (B100 case 2: no S12)', () => {
    expect(isOver(begin(), T0 + 3 * 24 * 3600 * 1000)).toBe(true);
  });
  it('a stand that is days old but paused is, by the clock, not over', () => {
    const p = pause(begin(), T0 + min(5));
    expect(isOver(p, T0 + 3 * 24 * 3600 * 1000)).toBe(false);
    expect(pause(advance(begin(), T0 + min(61)).active, T0 + min(61)).currentIndex).toBe(5);
  });
});

describe('changeCount (B83, B93)', () => {
  it('changes only countToday; the snapshot keeps the original number', () => {
    const a = changeCount(begin(), 7);
    expect(a.countToday).toBe(7);
    expect(a.snapshot.childCount).toBe(6);
  });
  it('start makes a copy: changing the training afterwards does not change the run', () => {
    const t = structuredClone(base);
    const a = start(t, [], 6, T0);
    t.blocks[0].durationSeconds = 60;
    expect(a.snapshot.blocks[0].durationSeconds).toBe(600);
  });
});

describe('live end versus catch-up (B44, B63, B100)', () => {
  it('a segment that ended just now is live → signal', () => {
    const now = T0 + min(10) + 250;
    const a = advance(begin(), now);
    expect(a.endedAt).toEqual([T0 + min(10)]);
    expect(liveEnd(a, now)).toBe('block1');
  });
  it('exactly at the window boundary still live; one ms later not', () => {
    expect(liveEnd(advance(begin(), T0 + min(10) + LIVE_END_MS), T0 + min(10) + LIVE_END_MS)).toBe('block1');
    expect(liveEnd(advance(begin(), T0 + min(10) + LIVE_END_MS + 1), T0 + min(10) + LIVE_END_MS + 1)).toBeNull();
  });
  it('catch-up after being hidden: only the last end could be live, older ends never', () => {
    const now = T0 + min(30) + 500; // block1, block2 and block3 ended; block3 just now
    const a = advance(begin(), now);
    expect(a.ended).toEqual(['block1', 'block2', 'block3']);
    expect(liveEnd(a, now)).toBe('block3');
    const later = T0 + min(31);
    expect(liveEnd(advance(begin(), later), later)).toBeNull();
  });
  it('nothing ended → null', () => {
    expect(liveEnd(advance(begin(), T0 + s(5)), T0 + s(5))).toBeNull();
  });
  it('the training ended while hidden → not live (B100: close silently)', () => {
    const now = T0 + min(70);
    const a = advance(begin(), now);
    expect(state(a.active, now).finished).toBe(true);
    expect(liveEnd(a, now)).toBeNull();
  });
});
