// Proposer (FR-06, FR-07, FR-09, FR-10, FR-23, B76, B82; architectuur §3.4).
// The rules apply to proposals of the app only; replacing a block yourself is free (FR-12, K04).
import type { BlockKey, ChildCount, Exercise, FieldSize, Training } from '../model/types';
import { BLOCK_KEYS, MATCH_SECONDS } from '../model/types';
import { fitsCount, fitsExercise, smallestFieldSize, STANDARD_DURATIONS } from '../model/rules';
import { shuffle, type Rng } from './rng';

export interface ProposalInput {
  count: ChildCount;
  room: FieldSize;
  /** Only the exercises; the match is not part of the choice (FR-08). */
  exercises: Exercise[];
  rng: Rng;
  /** The current training, for "Nieuw voorstel" (FR-23 rule 3). */
  previous?: Training;
  /** Local date and time; passed in, the core has no clock. */
  createdAt: string;
}

/** K31: a block repeats an exercise because there are too few to choose from (FR-23 rule 2). */
export interface Repeat {
  block: BlockKey;
  sameAs: BlockKey;
  /** Number of fitting exercises (N < 3). */
  fitting: number;
}

export type ProposalResult =
  | { kind: 'proposal'; training: Training; repeats: Repeat[]; fitting: number }
  /**
   * FR-23 rule 1: no proposal. 'count' when no exercise fits the number of children (B82, AC-49);
   * otherwise 'room' (AC-45). smallestField: what the smallest exercise for this number needs (S3-M, A8).
   */
  | { kind: 'none'; reason: 'room' | 'count'; smallestField: FieldSize | null };

/** Step 1 of §3.4: active exercises that satisfy FR-07 (a and c). */
export function fittingExercises(exercises: Exercise[], count: ChildCount, room: FieldSize): Exercise[] {
  return exercises.filter((e) => e.active && e.kind === 'exercise' && fitsExercise(e, count, room));
}

export function makeProposal(input: ProposalInput): ProposalResult {
  const { count, room, rng, previous } = input;
  const active = input.exercises.filter((e) => e.active && e.kind === 'exercise');
  const fitting = fittingExercises(active, count, room);

  // Step 2: nothing fits → a message with the reason (FR-23 rule 1, B82).
  if (fitting.length === 0) {
    const forCount = active.filter((e) => fitsCount(e, count));
    if (forCount.length === 0) return { kind: 'none', reason: 'count', smallestField: null };
    return { kind: 'none', reason: 'room', smallestField: smallestFieldSize(forCount) };
  }

  const ids = fitting.map((e) => e.id);
  let chosen: string[];
  if (ids.length >= 3) {
    if (previous) {
      // Step 4 (FR-23 rule 3, AC-47): first min(3, N − 3) exercises outside the previous proposal,
      // the rest from the previous one. An exercise of the previous proposal that no longer fits
      // (count or room changed) is not taken; then the rest is filled from the other fitting ones.
      const prev = new Set(BLOCK_KEYS.map((k) => previous.segments[k].exerciseId));
      const fresh = shuffle(
        ids.filter((id) => !prev.has(id)),
        rng,
      );
      const old = shuffle(
        ids.filter((id) => prev.has(id)),
        rng,
      );
      chosen = shuffle([...fresh, ...old].slice(0, 3), rng);
    } else {
      // Step 3 (AC-46): three different exercises.
      chosen = shuffle(ids, rng).slice(0, 3);
    }
  } else {
    // N < 3: repetition allowed (FR-23 rule 2), with as few repeats as possible.
    const all = shuffle(ids, rng);
    chosen = [...all];
    while (chosen.length < 3) chosen.push(all[Math.floor(rng() * all.length)]);
    chosen = shuffle(chosen, rng);
  }

  const repeats: Repeat[] = [];
  BLOCK_KEYS.forEach((block, i) => {
    const first = chosen.indexOf(chosen[i]);
    if (first < i) repeats.push({ block, sameAs: BLOCK_KEYS[first], fitting: ids.length });
  });

  // Step 5: standard distribution (FR-10) and the match (FR-08); W7 at the match is allowed (FR-14).
  const d = STANDARD_DURATIONS;
  const training: Training = {
    schemaVersion: 1,
    childCount: count,
    createdAt: input.createdAt,
    segments: {
      block1: { durationSeconds: d.block1, exerciseId: chosen[0] },
      changeover1: { durationSeconds: d.changeover1 },
      block2: { durationSeconds: d.block2, exerciseId: chosen[1] },
      drinkBreak: { durationSeconds: d.drinkBreak },
      changeover2: { durationSeconds: d.changeover2 },
      block3: { durationSeconds: d.block3, exerciseId: chosen[2] },
      changeover3: { durationSeconds: d.changeover3 },
      match: { durationSeconds: MATCH_SECONDS },
      closing: { durationSeconds: d.closing },
    },
  };
  return { kind: 'proposal', training, repeats, fitting: ids.length };
}
