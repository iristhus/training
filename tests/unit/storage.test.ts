// Step 5: storage layer with a fake localStorage (architectuur §2.2, §3.3, §7.1).
import { describe, expect, it } from 'vitest';
import { AppStore, DEFAULT_SETTINGS, KEYS, MemoryKeyValue, type KeyValue } from '../../src/store/storage';
import { isOver, start } from '../../src/core/timer/timer';
import { totalSeconds } from '../../src/core/model/rules';
import type { ActiveSessionV2 } from '../../src/core/model/migrate';
import { training, trainingV2 } from './helpers';

const t = training(['fx-alfa', 'fx-charlie', 'fx-hotel', 'fx-india'], 6);

describe('keys with the prefix o7:/training/ (B84, R18)', () => {
  it('five keys (B120, B167)', () => {
    expect(Object.values(KEYS)).toEqual([
      'o7:/training/:settings',
      'o7:/training/:lastTraining',
      'o7:/training/:active',
      'o7:/training/:countToday',
      'o7:/training/:blockCount',
    ]);
  });
});

describe('round trip', () => {
  it('settings, last training and active session come back', () => {
    const kv = new MemoryKeyValue();
    const a = new AppStore(kv);
    const settings = { ...DEFAULT_SETTINGS, room: { length: 30, width: 20 }, theme: 'dark' as const, sound: false };
    a.saveSettings(settings);
    a.saveLastTraining(t);
    const active = start(t, [], 7, 1000);
    a.saveActive(active);
    const b = new AppStore(kv);
    expect(b.loadSettings()).toEqual(settings);
    expect(b.loadLastTraining()).toEqual(t);
    expect(b.loadActive()).toEqual(active);
    b.clearActive();
    expect(new AppStore(kv).loadActive()).toBeNull();
    expect(new AppStore(kv).loadLastTraining()).toEqual(t); // B71: clearing the run keeps the training
  });
  it('first time: defaults, room 34 x 25 (FR-16), nothing else', () => {
    const a = new AppStore(new MemoryKeyValue());
    expect(a.loadSettings().room).toEqual({ length: 34, width: 25 });
    expect(a.loadLastTraining()).toBeNull();
    expect(a.loadActive()).toBeNull();
  });
  it('loadSettings returns a copy of the defaults', () => {
    const a = new AppStore(new MemoryKeyValue());
    a.loadSettings().room.length = 1;
    expect(a.loadSettings().room.length).toBe(34);
  });
});

describe('unreadable or unknown documents: defaults, and the document is thrown away', () => {
  it.each([
    ['not JSON', '{'],
    ['unknown schemaVersion', JSON.stringify({ ...DEFAULT_SETTINGS, schemaVersion: 2 })],
    ['wrong shape', JSON.stringify({ schemaVersion: 1, room: 'big' })],
    ['null', 'null'],
  ])('settings: %s', (_, raw) => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.settings, raw);
    expect(new AppStore(kv).loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(kv.getItem(KEYS.settings)).toBeNull();
  });
  it('a training with a different match duration is accepted (B161: adjustable)', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...t, match: { durationSeconds: 600 } }));
    expect(new AppStore(kv).loadLastTraining()?.match.durationSeconds).toBe(600);
  });
  it('a training with more than 5 exercise blocks or without a match is not accepted', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...t, blocks: [...t.blocks, ...t.blocks] }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...t, match: undefined }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
  });
  it('a training with a count outside 4–8 is not accepted (FR-05)', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...t, childCount: 9 }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
  });
  it('a training without an exercise id is not accepted', () => {
    const kv = new MemoryKeyValue();
    const broken = structuredClone(t) as unknown as { blocks: { exerciseId?: string }[] };
    delete broken.blocks[1].exerciseId;
    kv.setItem(KEYS.lastTraining, JSON.stringify(broken));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
  });
  it('a broken active session is not accepted', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.active, JSON.stringify({ ...start(t, [], 6, 0), countToday: 3 }));
    expect(new AppStore(kv).loadActive()).toBeNull();
  });
});

describe('failing storage', () => {
  const throwing: KeyValue = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
  it('a failing write is caught and flagged once; reading gives defaults', () => {
    const a = new AppStore(throwing);
    expect(a.writeFailed).toBe(false);
    expect(() => a.saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(a.writeFailed).toBe(true);
    expect(a.loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(() => a.clearActive()).not.toThrow();
  });
  it('no storage at all (null): works in memory, flagged', () => {
    const a = new AppStore(null);
    a.saveLastTraining(t);
    expect(a.writeFailed).toBe(true);
    expect(a.loadLastTraining()).toBeNull();
  });
});

describe('number for today before the start (B83, B120)', () => {
  it('same local date: comes back', () => {
    const kv = new MemoryKeyValue();
    new AppStore(kv).saveCountToday(7, '2026-12-15');
    expect(new AppStore(kv).loadCountToday('2026-12-15')).toBe(7);
  });
  it('another day: gone, and the key is thrown away', () => {
    const kv = new MemoryKeyValue();
    new AppStore(kv).saveCountToday(7, '2026-12-15');
    expect(new AppStore(kv).loadCountToday('2026-12-16')).toBeNull();
    expect(kv.getItem(KEYS.countToday)).toBeNull();
  });
  it('clear removes it; broken values are ignored', () => {
    const kv = new MemoryKeyValue();
    const a = new AppStore(kv);
    a.saveCountToday(5, '2026-12-15');
    a.clearCountToday();
    expect(a.loadCountToday('2026-12-15')).toBeNull();
    for (const raw of [
      '{',
      JSON.stringify({ schemaVersion: 1, count: 9, date: '2026-12-15' }),
      JSON.stringify({ schemaVersion: 1, count: 5, date: '15-12-2026' }),
    ]) {
      kv.setItem(KEYS.countToday, raw);
      expect(new AppStore(kv).loadCountToday('2026-12-15')).toBeNull();
    }
  });
});

describe('W-02 (B139): stored data of schemaVersion 1 (9 segments) is discarded, without a crash (architectuur §2.2)', () => {
  const v1Training = {
    schemaVersion: 1,
    childCount: 6,
    createdAt: '2026-12-15 10:00',
    segments: {
      block1: { durationSeconds: 600, exerciseId: 'fx-alfa' },
      changeover1: { durationSeconds: 120 },
      block2: { durationSeconds: 600, exerciseId: 'fx-charlie' },
      drinkBreak: { durationSeconds: 300 },
      changeover2: { durationSeconds: 120 },
      block3: { durationSeconds: 600, exerciseId: 'fx-hotel' },
      changeover3: { durationSeconds: 120 },
      match: { durationSeconds: 900 },
      closing: { durationSeconds: 240 },
    },
  };
  it('an old last training is thrown away; the settings and the number for today stay', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify(v1Training));
    const settings = { ...DEFAULT_SETTINGS, theme: 'dark' as const };
    kv.setItem(KEYS.settings, JSON.stringify(settings));
    kv.setItem(KEYS.countToday, JSON.stringify({ schemaVersion: 1, count: 7, date: '2026-12-15' }));
    const a = new AppStore(kv);
    expect(a.loadLastTraining()).toBeNull();
    expect(kv.getItem(KEYS.lastTraining)).toBeNull();
    expect(a.loadSettings()).toEqual(settings);
    expect(a.loadCountToday('2026-12-15')).toBe(7);
  });
  it('an old active session is thrown away (no S12)', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(
      KEYS.active,
      JSON.stringify({
        schemaVersion: 1,
        snapshot: v1Training,
        exercises: [],
        countToday: 6,
        currentIndex: 3,
        segmentStartedAt: 0,
        pausedAt: null,
        skipped: 0,
      }),
    );
    expect(new AppStore(kv).loadActive()).toBeNull();
    expect(kv.getItem(KEYS.active)).toBeNull();
  });
  it('a v2 shape with a v1 number, or the other way around, is also rejected', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...t, schemaVersion: 1 }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...v1Training, schemaVersion: 2 }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
  });
});

describe('AC-58, B159, B163: schema 2 (before W-04) is converted without loss, and written back', () => {
  const v2 = (() => {
    const x = trainingV2(['fx-alfa', 'fx-charlie', 'fx-hotel', 'fx-india'], 7);
    x.segments.block2 = { exerciseId: 'fx-echo', durationSeconds: 720 }; // replaced and changed
    return x;
  })();
  it('the last training: same 4 exercise blocks in order, same durations, the match last; no closing', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify(v2));
    const t3 = new AppStore(kv).loadLastTraining()!;
    expect(t3).toEqual({
      schemaVersion: 3,
      childCount: 7,
      createdAt: v2.createdAt,
      blocks: [
        { exerciseId: 'fx-alfa', durationSeconds: 600 },
        { exerciseId: 'fx-echo', durationSeconds: 720 },
        { exerciseId: 'fx-hotel', durationSeconds: 600 },
        { exerciseId: 'fx-india', durationSeconds: 600 },
      ],
      match: { durationSeconds: 900 },
    });
    expect(totalSeconds(t3)).toBe(600 + 720 + 600 + 600 + 900); // the sum of the 5 blocks
    expect(JSON.parse(kv.getItem(KEYS.lastTraining)!).schemaVersion).toBe(3); // written back
  });
  const activeV2 = (currentIndex: number): ActiveSessionV2 => ({
    schemaVersion: 2,
    snapshot: v2,
    exercises: [],
    countToday: 7,
    currentIndex,
    segmentStartedAt: 1_000,
    pausedAt: 5_000,
    skipped: 1,
  });
  it.each([
    [1, 1],
    [4, 4],
    [5, 5],
    [6, 5],
  ])('a running training at index %i (v2) → index %i (v3), same timing (B163)', (from, to) => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.active, JSON.stringify(activeV2(from)));
    const a = new AppStore(kv).loadActive()!;
    expect(a).toMatchObject({
      schemaVersion: 3,
      currentIndex: to,
      segmentStartedAt: 1_000,
      pausedAt: 5_000,
      skipped: 1,
    });
    expect(a.snapshot.blocks).toHaveLength(4);
    // in the closing (5) or finished (6): finished in schema 3, so no "Doorgaan waar je was?" (AC-58)
    expect(isOver(a, 5_000)).toBe(from >= 5);
  });
  it('schema 1 (before W-02) is still thrown away silently (AC-53)', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.lastTraining, JSON.stringify({ ...v2, schemaVersion: 1 }));
    expect(new AppStore(kv).loadLastTraining()).toBeNull();
    expect(kv.getItem(KEYS.lastTraining)).toBeNull();
  });
});

describe('B167: the last chosen number of blocks', () => {
  it('the first time 4; a saved choice comes back; an invalid one gives 4 again', () => {
    const kv = new MemoryKeyValue();
    expect(new AppStore(kv).loadBlockCount()).toBe(4);
    new AppStore(kv).saveBlockCount(6);
    expect(new AppStore(kv).loadBlockCount()).toBe(6);
    kv.setItem(KEYS.blockCount, JSON.stringify({ schemaVersion: 1, count: 7 }));
    expect(new AppStore(kv).loadBlockCount()).toBe(4);
  });
  it('the settings document is unchanged, so stored settings stay valid', () => {
    const kv = new MemoryKeyValue();
    kv.setItem(KEYS.settings, JSON.stringify({ ...DEFAULT_SETTINGS, room: { length: 30, width: 20 } }));
    new AppStore(kv).saveBlockCount(2);
    expect(new AppStore(kv).loadSettings().room).toEqual({ length: 30, width: 20 });
  });
});
