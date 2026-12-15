// Proposer according to FR-23 (B76, B82), since W-04 with n = 1–6 blocks incl. the match (B160–B167).
// Test names refer to the rules of FR-23 and the ACs of requirements v4.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { check, warnings } from '../../src/core/check/check';
import {
  addBlock,
  clampBlockCount,
  makeProposal,
  removeBlock,
  type ProposalResult,
} from '../../src/core/proposal/proposal';
import { seededRng } from '../../src/core/proposal/rng';
import { DEFAULT_ROOM, fitsCount, fitsRoom, totalSeconds } from '../../src/core/model/rules';
import { CHILD_COUNTS, segmentOrder, type ChildCount, type Exercise, type Training } from '../../src/core/model/types';
import { fixture, training } from './helpers';

const cat = fixture();
const SEED = Number(process.env.PROPERTY_SEED ?? 20261215);
const ROOMS = [DEFAULT_ROOM, { length: 20, width: 20 }, { length: 50, width: 40 }];
const CREATED = '2026-12-15 10:00';
const COUNTS = [1, 2, 3, 4, 5, 6];

const propose = (
  count: ChildCount,
  room = DEFAULT_ROOM,
  seed = 1,
  exercises = cat.exercises,
  previous?: Training,
  blockCount = 4,
) => makeProposal({ count, room, blockCount, exercises, rng: seededRng(seed), previous, createdAt: CREATED });
function trainingOf(r: ProposalResult): Training {
  if (r.kind !== 'proposal') throw new Error(`geen training: ${r.reason}`);
  return r.training;
}
const blockIds = (t: Training) => t.blocks.map((b) => b.exerciseId);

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

describe(`property test over 1–6 blocks, base seed ${SEED} (AC-01, 03, 04, 09, 11, 25, 27, 46, 54, 55, 57; B164)`, () => {
  console.info(`property test base seed: ${SEED} (override with PROPERTY_SEED)`);
  for (const count of CHILD_COUNTS) {
    for (const room of ROOMS) {
      it(`${count} children, room ${room.length} x ${room.width}: 25 trainings per number of blocks`, () => {
        for (const n of COUNTS) {
          for (let i = 0; i < 25; i++) {
            const seed = SEED + i;
            const r = propose(count, room, seed, cat.exercises, undefined, n);
            const t = trainingOf(r);
            const ctx = `n ${n} seed ${seed}`;
            // AC-54: exactly n blocks: n − 1 exercise blocks and the match last (AC-55, AC-11)
            expect(t.blocks, `AC-54 ${ctx}`).toHaveLength(n - 1);
            expect(segmentOrder(t), `AC-11/AC-55 ${ctx}`).toHaveLength(n);
            expect(segmentOrder(t).at(-1), `AC-03/AC-55 ${ctx}`).toBe('match');
            // AC-57: no closing in the training at all
            expect(JSON.stringify(t), `AC-57 ${ctx}`).not.toMatch(/closing/);
            // AC-01: the total is the sum, (n − 1) x 10 + 15 (B160)
            expect(totalSeconds(t), `AC-01 ${ctx}`).toBe((n - 1) * 600 + 900);
            expect(t.match.durationSeconds, `AC-04 ${ctx}`).toBe(900);
            for (const b of t.blocks) {
              expect(b.durationSeconds, `AC-09 ${ctx}`).toBe(600);
              const e = cat.exercises.find((x) => x.id === b.exerciseId)!;
              expect(fitsCount(e, count), `AC-25 ${ctx} ${e.id}`).toBe(true);
              expect(fitsRoom(e, room), `AC-27 ${ctx} ${e.id}`).toBe(true);
            }
            if (r.kind === 'proposal' && r.fitting >= n - 1)
              expect(new Set(blockIds(t)).size, `AC-46 ${ctx}`).toBe(n - 1);
            const w = warnings(check(t, room, count, cat));
            expect(
              w.every((f) => f.code === 'W7' && f.segment === 'match'),
              `FR-14: only W7 at the match ${ctx}`,
            ).toBe(true);
          }
        }
      });
    }
  }
});

describe('FR-05 (B160, B161): the number of blocks', () => {
  it('is kept within 1–6', () => {
    expect([0, 1, 4, 6, 7, -3, NaN, 2.6].map(clampBlockCount)).toEqual([1, 1, 4, 6, 6, 1, 1, 3]);
  });
  it('AC-54: 1 block is only the match (45 → 15 min)', () => {
    const t = trainingOf(propose(6, DEFAULT_ROOM, 1, cat.exercises, undefined, 1));
    expect(t.blocks).toEqual([]);
    expect(t.match.durationSeconds).toBe(900);
  });
});

describe('FR-23 rule 1: no training, but a message (not at 1 block, B164)', () => {
  it('AC-45: room too small for every exercise (catalog-all-sized) → none/room', () => {
    const all = fixture('catalog-all-sized').exercises;
    const r = propose(6, { length: 9, width: 9 }, 1, all);
    expect(r).toEqual({ kind: 'none', reason: 'room', smallestField: { length: 10, width: 10 } });
  });
  it('B164: at 1 block the same room gives a training with only the match', () => {
    const all = fixture('catalog-all-sized').exercises;
    const t = trainingOf(propose(6, { length: 9, width: 9 }, 1, all, undefined, 1));
    expect(t.blocks).toEqual([]);
  });
  it('with a form without field size in the catalog, rule 1 does not occur for the room', () => {
    expect(propose(6, { length: 1, width: 1 }).kind).toBe('proposal');
  });
  it('AC-49 (B82): catalog-count-gap → none/count at 4 children, a training at 5–8; at 1 block always', () => {
    const gap = fixture('catalog-count-gap').exercises;
    expect(propose(4, DEFAULT_ROOM, 1, gap)).toEqual({ kind: 'none', reason: 'count', smallestField: null });
    expect(propose(4, DEFAULT_ROOM, 1, gap, undefined, 1).kind).toBe('proposal');
    for (const n of [5, 6, 7, 8] as ChildCount[]) expect(propose(n, DEFAULT_ROOM, 1, gap).kind).toBe('proposal');
  });
  it('inactive exercises never count', () => {
    const inactive = cat.exercises.map((e) => ({ ...e, active: false }));
    expect(propose(6, DEFAULT_ROOM, 1, inactive)).toMatchObject({ kind: 'none', reason: 'count' });
  });
});

describe('FR-23 rule 2 (B161, B166): no repeat when N >= k; else as evenly as possible, with a reason (K31)', () => {
  it('N = 1, 5 exercise blocks: the same exercise five times, four repeats with reason', () => {
    const r = propose(6, DEFAULT_ROOM, 3, catalogOfN(1), undefined, 6);
    expect(r.kind === 'proposal' && r.repeats).toEqual([
      { block: 'block2', sameAs: 'block1', fitting: 1 },
      { block: 'block3', sameAs: 'block1', fitting: 1 },
      { block: 'block4', sameAs: 'block1', fitting: 1 },
      { block: 'block5', sameAs: 'block1', fitting: 1 },
    ]);
  });
  it.each([
    [2, 6],
    [3, 6],
    [2, 4],
    [4, 6],
  ])('N = %i, n = %i: every exercise used, counts differ by at most 1 (B166)', (n, blocks) => {
    for (let seed = 0; seed < 50; seed++) {
      const r = propose(6, DEFAULT_ROOM, seed, catalogOfN(n), undefined, blocks);
      if (r.kind !== 'proposal') throw new Error();
      const ids = blockIds(r.training);
      const counts = [...new Set(ids)].map((id) => ids.filter((x) => x === id).length);
      expect(new Set(ids).size).toBe(n);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      expect(r.repeats).toHaveLength(blocks - 1 - n);
      expect(r.repeats.every((x) => x.fitting === n)).toBe(true);
    }
  });
  it('N >= k: no repeats', () => {
    const r = propose(6, DEFAULT_ROOM, 3, catalogOfN(3));
    expect(r.kind === 'proposal' && r.repeats).toEqual([]);
  });
});

describe('FR-23 rule 3 (AC-47): "Nieuwe training", 5 times in a row, overlap <= max(0, 2k − N)', () => {
  for (const blocks of [2, 4, 6]) {
    const k = blocks - 1;
    for (const n of [k, k + 1, 2 * k - 1, 2 * k, 10].filter((x) => x >= k)) {
      it(`k = ${k}, N = ${n}`, () => {
        const exercises = catalogOfN(n);
        for (let start = 0; start < 20; start++) {
          const rng = seededRng(SEED + start);
          const make = (previous?: Training) =>
            trainingOf(
              makeProposal({
                count: 6,
                room: DEFAULT_ROOM,
                blockCount: blocks,
                exercises,
                rng,
                previous,
                createdAt: CREATED,
              }),
            );
          let current = make();
          for (let round = 0; round < 5; round++) {
            const next = make(current);
            const overlap = new Set(blockIds(next).filter((id) => blockIds(current).includes(id))).size;
            expect(overlap, `seed ${SEED + start} round ${round}`).toBeLessThanOrEqual(Math.max(0, 2 * k - n));
            expect(new Set(blockIds(next)).size).toBe(k);
            current = next;
          }
        }
      });
    }
  }
  it('a previous exercise that no longer fits is replaced by another fitting one', () => {
    const prev = trainingOf(propose(6, DEFAULT_ROOM, 1));
    const withDelta: Training = {
      ...prev,
      blocks: [{ durationSeconds: 600, exerciseId: 'fx-delta' }, ...prev.blocks.slice(1)],
    };
    // at 5 children fx-delta (6–8) no longer fits
    const next = trainingOf(propose(5, DEFAULT_ROOM, 2, cat.exercises, withDelta));
    expect(blockIds(next)).not.toContain('fx-delta');
    expect(new Set(blockIds(next)).size).toBe(3);
  });
});

describe('the block stepper (K41, B167): + before the match, − the last exercise block', () => {
  const input = { count: 6 as ChildCount, room: DEFAULT_ROOM, exercises: cat.exercises, rng: seededRng(5) };
  it('+ adds a 10 min block with a fitting exercise that is not yet in the training; the match stays last', () => {
    const t = training(['fx-alfa', 'fx-bravo']);
    const t2 = addBlock(t, input)!;
    expect(t2.blocks).toHaveLength(3);
    expect(t2.blocks.slice(0, 2)).toEqual(t.blocks); // the other blocks keep their changes
    expect(t2.blocks[2].durationSeconds).toBe(600);
    expect(['fx-alfa', 'fx-bravo']).not.toContain(t2.blocks[2].exerciseId);
    expect(t2.match).toEqual(t.match);
  });
  it('+ with too few exercises takes one that occurs least (B166)', () => {
    const t = training(['fx-n2-0', 'fx-n2-1', 'fx-n2-0']);
    const t2 = addBlock(t, { ...input, exercises: catalogOfN(2) })!;
    expect(t2.blocks[3].exerciseId).toBe('fx-n2-1');
  });
  it('+ is not possible at 6 blocks or when no exercise fits (then "+" is off)', () => {
    expect(addBlock(training(['a', 'b', 'c', 'd', 'e']), input)).toBeNull();
    expect(addBlock(training([]), { ...input, room: { length: 1, width: 1 }, exercises: catalogOfN(2) })).toBeNull();
  });
  it('− removes the last exercise block; not at 1 block', () => {
    const t = training(['fx-alfa', 'fx-bravo', 'fx-charlie']);
    expect(removeBlock(t)!.blocks.map((b) => b.exerciseId)).toEqual(['fx-alfa', 'fx-bravo']);
    expect(removeBlock(training([]))).toBeNull();
  });
});

describe('FR-23 general', () => {
  it('the same seed gives the same training (deterministic)', () => {
    expect(propose(6, DEFAULT_ROOM, 42)).toEqual(propose(6, DEFAULT_ROOM, 42));
  });
  it('the match is never chosen as a block (FR-08)', () => {
    const withMatch = [...cat.exercises, { ...cat.exercises[0], id: 'as-match', kind: 'match' as const }];
    for (let s = 0; s < 50; s++)
      expect(blockIds(trainingOf(propose(6, DEFAULT_ROOM, s, withMatch, undefined, 6)))).not.toContain('as-match');
  });
  it('the training keeps the number of children and the given creation time; schema 3', () => {
    const t = trainingOf(propose(7));
    expect(t).toMatchObject({ childCount: 7, createdAt: CREATED, schemaVersion: 3 });
  });
});

describe('B164: sample with the real catalog (catalog/), every number of children 4–8 x every number of blocks 1–6', () => {
  const real = (
    JSON.parse(readFileSync('catalog/exercises.json', 'utf8')) as { exercises: Exercise[] }
  ).exercises.filter((e) => e.active && e.reviewed && e.approved);
  for (const count of CHILD_COUNTS) {
    it(`${count} children: 5 trainings per number of blocks, each one valid`, () => {
      for (const n of COUNTS) {
        for (let i = 0; i < 5; i++) {
          const r = propose(count, DEFAULT_ROOM, SEED + i, real, undefined, n);
          const t = trainingOf(r); // AC-50: never "no training" with the real catalog
          expect(t.blocks).toHaveLength(n - 1);
          expect(new Set(blockIds(t)).size, `n ${n}: no repeat while enough fit (AC-46)`).toBe(n - 1);
          const w = warnings(check(t, DEFAULT_ROOM, count, { exercises: real, match: cat.match }));
          expect(w.every((f) => f.code === 'W7' && f.segment === 'match')).toBe(true);
        }
      }
    });
  }
});
