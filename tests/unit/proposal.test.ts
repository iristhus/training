// Step 3: proposer according to FR-23 (B76, B82). Test names refer to the rules of FR-23.
import { describe, expect, it } from 'vitest';
import { check, warnings } from '../../src/core/check/check';
import { makeProposal, type ProposalResult } from '../../src/core/proposal/proposal';
import { seededRng } from '../../src/core/proposal/rng';
import { DEFAULT_ROOM, fitsCount, fitsRoom, totalSeconds } from '../../src/core/model/rules';
import {
  BLOCK_KEYS,
  CHILD_COUNTS,
  SEGMENT_ORDER,
  type ChildCount,
  type Exercise,
  type Training,
} from '../../src/core/model/types';
import { fixture } from './helpers';

const cat = fixture();
const SEED = Number(process.env.PROPERTY_SEED ?? 20261215);
const ROOMS = [DEFAULT_ROOM, { length: 20, width: 20 }, { length: 50, width: 40 }];
const CREATED = '2026-12-15 10:00';

const propose = (count: ChildCount, room = DEFAULT_ROOM, seed = 1, exercises = cat.exercises, previous?: Training) =>
  makeProposal({ count, room, exercises, rng: seededRng(seed), previous, createdAt: CREATED });
function trainingOf(r: ProposalResult): Training {
  if (r.kind !== 'proposal') throw new Error(`geen voorstel: ${r.reason}`);
  return r.training;
}
const blockIds = (t: Training) => BLOCK_KEYS.map((k) => t.segments[k].exerciseId);

/** A catalog of exactly N exercises that fit every number 4–8 in the standard room. */
function catalogOfN(n: number): Exercise[] {
  return Array.from({ length: n }, (_, i) => ({
    ...cat.exercises[0],
    id: `fx-n${n}-${i}`,
    name: `Testvorm ${i}`,
    playersMin: 4,
    playersMax: 8,
  }));
}

describe(`property test, base seed ${SEED} (AC-01, 03, 04, 09, 11, 25, 27, 44, 46; P09; B139)`, () => {
  console.info(`property test base seed: ${SEED} (override with PROPERTY_SEED)`);
  for (const count of CHILD_COUNTS) {
    for (const room of ROOMS) {
      it(`${count} children, room ${room.length} x ${room.width}: 100 proposals`, () => {
        for (let i = 0; i < 100; i++) {
          const seed = SEED + i;
          const r = propose(count, room, seed);
          const t = trainingOf(r);
          const s = t.segments;
          const ctx = `seed ${seed}`;
          expect(totalSeconds(s), `AC-01 ${ctx}`).toBe(3600);
          expect(Object.keys(s), `AC-11 ${ctx}`).toEqual([...SEGMENT_ORDER]);
          expect(SEGMENT_ORDER, `AC-11/AC-51 ${ctx}`).toEqual([
            'block1',
            'block2',
            'block3',
            'block4',
            'match',
            'closing',
          ]);
          expect(SEGMENT_ORDER.slice(-2), `AC-03 ${ctx}`).toEqual(['match', 'closing']);
          expect(s.closing.durationSeconds, `AC-03 ${ctx}`).toBe(300);
          expect(s.match.durationSeconds, `AC-04/AC-44 ${ctx}`).toBe(900);
          for (const k of BLOCK_KEYS) {
            expect(s[k].durationSeconds, `AC-09 ${ctx}`).toBe(600);
            const e = cat.exercises.find((x) => x.id === s[k].exerciseId)!;
            expect(fitsCount(e, count), `AC-25 ${ctx} ${e.id}`).toBe(true);
            expect(fitsRoom(e, room), `AC-27 ${ctx} ${e.id}`).toBe(true);
          }
          expect(BLOCK_KEYS, `AC-09 ${ctx}`).toHaveLength(4);
          if (r.kind === 'proposal' && r.fitting >= 4) expect(new Set(blockIds(t)).size, `AC-46 ${ctx}`).toBe(4);
          const w = warnings(check(t, room, count, cat));
          expect(
            w.every((f) => f.code === 'W7' && f.segment === 'match'),
            `FR-14: only W7 at the match ${ctx}`,
          ).toBe(true);
        }
      });
    }
  }
});

describe('FR-23 rule 1: no proposal, but a message', () => {
  it('AC-45: room too small for every exercise (catalog-all-sized) → none/room', () => {
    const all = fixture('catalog-all-sized').exercises;
    const r = propose(6, { length: 9, width: 9 }, 1, all);
    expect(r).toEqual({ kind: 'none', reason: 'room', smallestField: { length: 10, width: 10 } });
  });
  it('with a form without field size in the catalog, rule 1 does not occur for the room', () => {
    expect(propose(6, { length: 1, width: 1 }).kind).toBe('proposal');
  });
  it('AC-49 (B82): catalog-count-gap → none/count at 4 children, a proposal at 5–8', () => {
    const gap = fixture('catalog-count-gap').exercises;
    expect(propose(4, DEFAULT_ROOM, 1, gap)).toEqual({ kind: 'none', reason: 'count', smallestField: null });
    for (const n of [5, 6, 7, 8] as ChildCount[]) expect(propose(n, DEFAULT_ROOM, 1, gap).kind).toBe('proposal');
  });
  it('inactive exercises never count', () => {
    const inactive = cat.exercises.map((e) => ({ ...e, active: false }));
    expect(propose(6, DEFAULT_ROOM, 1, inactive)).toMatchObject({ kind: 'none', reason: 'count' });
  });
});

describe('FR-23 rule 2: no exercise twice when N >= 4; repetition with a reason when N < 4 (K31, B139)', () => {
  it('N = 1: all four blocks the same exercise, three repeats with reason', () => {
    const r = propose(6, DEFAULT_ROOM, 3, catalogOfN(1));
    expect(r.kind === 'proposal' && r.repeats).toEqual([
      { block: 'block2', sameAs: 'block1', fitting: 1 },
      { block: 'block3', sameAs: 'block1', fitting: 1 },
      { block: 'block4', sameAs: 'block1', fitting: 1 },
    ]);
  });
  it.each([2, 3])('N = %i: every exercise used, the fewest repeats, each with a reason', (n) => {
    for (let seed = 0; seed < 50; seed++) {
      const r = propose(6, DEFAULT_ROOM, seed, catalogOfN(n));
      if (r.kind !== 'proposal') throw new Error();
      expect(new Set(blockIds(r.training)).size).toBe(n);
      expect(r.repeats).toHaveLength(4 - n);
      expect(r.repeats.every((x) => x.fitting === n)).toBe(true);
    }
  });
  it('N >= 4: no repeats', () => {
    const r = propose(6, DEFAULT_ROOM, 3, catalogOfN(4));
    expect(r.kind === 'proposal' && r.repeats).toEqual([]);
  });
});

describe('FR-23 rule 3 (AC-47, B139): "Nieuw voorstel", 5 times in a row, overlap <= max(0, 8 − N)', () => {
  for (const n of [4, 5, 6, 7, 8, 10]) {
    it(`N = ${n}`, () => {
      const exercises = catalogOfN(n);
      for (let start = 0; start < 20; start++) {
        const rng = seededRng(SEED + start);
        let current = trainingOf(makeProposal({ count: 6, room: DEFAULT_ROOM, exercises, rng, createdAt: CREATED }));
        for (let round = 0; round < 5; round++) {
          const next = trainingOf(
            makeProposal({ count: 6, room: DEFAULT_ROOM, exercises, rng, previous: current, createdAt: CREATED }),
          );
          const overlap = new Set(blockIds(next).filter((id) => blockIds(current).includes(id))).size;
          expect(overlap, `seed ${SEED + start} round ${round}`).toBeLessThanOrEqual(Math.max(0, 8 - n));
          if (n >= 8) expect(overlap).toBe(0);
          expect(new Set(blockIds(next)).size).toBe(4);
          current = next;
        }
      }
    });
  }
  it('a previous exercise that no longer fits is replaced by another fitting one', () => {
    const prev = trainingOf(propose(6, DEFAULT_ROOM, 1));
    const withDelta = {
      ...prev,
      segments: { ...prev.segments, block1: { durationSeconds: 600, exerciseId: 'fx-delta' } },
    };
    // at 5 children fx-delta (6–8) no longer fits
    const next = trainingOf(propose(5, DEFAULT_ROOM, 2, cat.exercises, withDelta));
    expect(blockIds(next)).not.toContain('fx-delta');
    expect(new Set(blockIds(next)).size).toBe(4);
  });
});

describe('FR-23 general', () => {
  it('the same seed gives the same proposal (deterministic)', () => {
    expect(propose(6, DEFAULT_ROOM, 42)).toEqual(propose(6, DEFAULT_ROOM, 42));
  });
  it('the match is never chosen as a block (FR-08)', () => {
    const withMatch = [...cat.exercises, { ...cat.exercises[0], id: 'as-match', kind: 'match' as const }];
    for (let s = 0; s < 50; s++)
      expect(blockIds(trainingOf(propose(6, DEFAULT_ROOM, s, withMatch)))).not.toContain('as-match');
  });
  it('the training keeps the number of children and the given creation time', () => {
    const t = trainingOf(propose(7));
    expect(t.childCount).toBe(7);
    expect(t.createdAt).toBe(CREATED);
  });
});
