// Proposer (FR-06, FR-07, FR-09, FR-10, FR-23, B76, B82; architectuur §3.4). W-04 (B160–B167): the
// trainer chooses n = 1–6 blocks including the match; the app fills k = n − 1 exercise blocks.
// The rules apply to trainings made by the app only; replacing a block yourself is free (FR-12, K04).
import type { BlockKey, ChildCount, Exercise, FieldSize, Training } from '../model/types';
import { BLOCK_COUNT_MAX, BLOCK_COUNT_MIN, blockKey, TRAINING_SCHEMA } from '../model/types';
import { BLOCK_SECONDS, fitsCount, fitsExercise, MATCH_SECONDS, smallestFieldSize } from '../model/rules';
import { shuffle, type Rng } from './rng';

export interface ProposalInput {
  count: ChildCount;
  room: FieldSize;
  /** n: the number of blocks including the match, 1–6 (FR-05, B161). */
  blockCount: number;
  /** Only the exercises; the match is not part of the choice (FR-08). */
  exercises: Exercise[];
  rng: Rng;
  /** The current training, for "Nieuwe training" (FR-23 rule 3). */
  previous?: Training;
  /** Local date and time; passed in, the core has no clock. */
  createdAt: string;
}

/** K31: a block repeats an exercise because there are too few to choose from (FR-23 rule 2, B166). */
export interface Repeat {
  block: BlockKey;
  sameAs: BlockKey;
  /** Number of fitting exercises (fewer than the number of exercise blocks). */
  fitting: number;
}

export type ProposalResult =
  | { kind: 'proposal'; training: Training; repeats: Repeat[]; fitting: number }
  /**
   * FR-23 rule 1: no training. 'count' when no exercise fits the number of children (B82, AC-49);
   * otherwise 'room' (AC-45). smallestField: what the smallest exercise for this number needs (S3-M, A8).
   * Never at 1 block (only the match): then rule 1 does not apply (B164).
   */
  | { kind: 'none'; reason: 'room' | 'count'; smallestField: FieldSize | null };

/** Step 1 of §3.4: active exercises that satisfy FR-07 (a and c). */
export function fittingExercises(exercises: Exercise[], count: ChildCount, room: FieldSize): Exercise[] {
  return exercises.filter((e) => e.active && e.kind === 'exercise' && fitsExercise(e, count, room));
}

/** n within 1–6 (FR-05); anything else is brought back to the nearest bound. */
export const clampBlockCount = (n: number) =>
  Math.min(BLOCK_COUNT_MAX, Math.max(BLOCK_COUNT_MIN, Math.round(Number.isFinite(n) ? n : BLOCK_COUNT_MIN)));

/**
 * k exercises from the fitting ids. N ≥ k: k different ones (rule 2), with rule 3 against `previousIds`.
 * N < k: every fitting exercise as evenly as possible (round-robin), so an exercise comes more than twice
 * only when that cannot be avoided (B166).
 */
function choose(ids: string[], k: number, rng: Rng, previousIds?: Set<string>): string[] {
  if (k === 0) return [];
  if (ids.length >= k) {
    if (!previousIds) return shuffle(ids, rng).slice(0, k); // Step 3 (AC-46): k different exercises.
    // Step 4 (FR-23 rule 3, AC-47): first the exercises outside the previous training, then the rest.
    // An exercise of the previous training that no longer fits is not taken.
    const fresh = shuffle(
      ids.filter((id) => !previousIds.has(id)),
      rng,
    );
    const old = shuffle(
      ids.filter((id) => previousIds.has(id)),
      rng,
    );
    return shuffle([...fresh, ...old].slice(0, k), rng);
  }
  const order = shuffle(ids, rng);
  return shuffle(
    Array.from({ length: k }, (_, i) => order[i % order.length]),
    rng,
  );
}

/** K31: every block whose exercise already occurs in an earlier block. */
export function repeatsIn(t: Training, fitting: number): Repeat[] {
  const out: Repeat[] = [];
  t.blocks.forEach((b, i) => {
    const first = t.blocks.findIndex((x) => x.exerciseId === b.exerciseId);
    if (first < i) out.push({ block: blockKey(i), sameAs: blockKey(first), fitting });
  });
  return out;
}

export function makeProposal(input: ProposalInput): ProposalResult {
  const { count, room, rng, previous } = input;
  const k = clampBlockCount(input.blockCount) - 1;
  const active = input.exercises.filter((e) => e.active && e.kind === 'exercise');
  const fitting = fittingExercises(active, count, room);

  // Step 2: nothing fits → a message with the reason (FR-23 rule 1, B82); not at 1 block (B164).
  if (fitting.length === 0 && k > 0) {
    const forCount = active.filter((e) => fitsCount(e, count));
    if (forCount.length === 0) return { kind: 'none', reason: 'count', smallestField: null };
    return { kind: 'none', reason: 'room', smallestField: smallestFieldSize(forCount) };
  }

  const ids = fitting.map((e) => e.id);
  const previousIds = previous ? new Set(previous.blocks.map((b) => b.exerciseId)) : undefined;
  const chosen = choose(ids, k, rng, previousIds);

  // Step 5: standard distribution (FR-10, B160, B161) and the match as the last block (FR-08, FR-09);
  // W7 at the match is allowed (FR-14).
  const training: Training = {
    schemaVersion: TRAINING_SCHEMA,
    childCount: count,
    createdAt: input.createdAt,
    blocks: chosen.map((exerciseId) => ({ exerciseId, durationSeconds: BLOCK_SECONDS })),
    match: { durationSeconds: MATCH_SECONDS },
  };
  return { kind: 'proposal', training, repeats: repeatsIn(training, ids.length), fitting: ids.length };
}

export interface AddBlockInput {
  count: ChildCount;
  room: FieldSize;
  exercises: Exercise[];
  rng: Rng;
}

/**
 * "+" in S3 (K41, B167): one exercise block of 10 min before the match, with an exercise by FR-23: a fitting
 * one that is not yet in the training, else one that occurs least (B166). null when the training already
 * has 6 blocks or no exercise fits (then "+" is off).
 */
export function addBlock(t: Training, input: AddBlockInput): Training | null {
  if (t.blocks.length + 1 >= BLOCK_COUNT_MAX) return null;
  const ids = fittingExercises(input.exercises, input.count, input.room).map((e) => e.id);
  if (ids.length === 0) return null;
  const uses = (id: string) => t.blocks.filter((b) => b.exerciseId === id).length;
  const least = Math.min(...ids.map(uses));
  const candidates = ids.filter((id) => uses(id) === least);
  const exerciseId = candidates[Math.floor(input.rng() * candidates.length)];
  return { ...t, blocks: [...t.blocks, { exerciseId, durationSeconds: BLOCK_SECONDS }] };
}

/** "−" in S3 (K41): the last exercise block goes (the one right before the match); the match stays. */
export function removeBlock(t: Training): Training | null {
  if (t.blocks.length === 0) return null;
  return { ...t, blocks: t.blocks.slice(0, -1) };
}
