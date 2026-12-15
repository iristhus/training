// Shared rules of the domain. One place per rule, with its FR/B number (bouwplan §6.2).
import type { ChildCount, Exercise, FieldSize, Training } from './types';

/** Standard room, first time and for the catalog count (FR-16, B21; B93). */
export const DEFAULT_ROOM: FieldSize = { length: 34, width: 25 };

// W-05 (B172): there is no upper limit for an exercise block any more (W4 and BLOCK_MAX_SECONDS removed);
// the default stays 10 min (BLOCK_SECONDS) and the stepper stops at 60:00 (B126).
/** Steppers change a duration per minute (B54, K02); since W-04 also the match (B161). */
export const STEP_SECONDS = 60;

/**
 * Standard distribution of FR-10 (B160, B161): every exercise block 10 min, the match 15 min.
 * There is no fixed total any more (H1 and W1 lapsed, B160): the total is the sum of the parts.
 */
export const BLOCK_SECONDS = 10 * 60;
export const MATCH_SECONDS = 15 * 60;
/** H3 (B02, B162): the match lasts at least 15 min; shorter gives W3. */
export const MATCH_MIN_SECONDS = 15 * 60;

/** Minimum number of fitting exercises per number of children in the catalog (B82, B93, B141, AC-50). */
export const CATALOG_MINIMUM: { readonly [K in ChildCount]: number } = { 4: 4, 5: 6, 6: 6, 7: 4, 8: 4 };

/** A field fits a room in at least one orientation (AC-27). */
export function fieldFits(field: FieldSize, room: FieldSize): boolean {
  return (
    (field.length <= room.length && field.width <= room.width) ||
    (field.length <= room.width && field.width <= room.length)
  );
}

/**
 * FR-07c: fits the room if at least one size variant fits (architectuur §3.1.1, AC-27).
 * An exercise without field size does not fall out on the room (FR-07c, B52).
 */
export function fitsRoom(exercise: Pick<Exercise, 'fieldSizes'>, room: FieldSize): boolean {
  if (exercise.fieldSizes === null) return true;
  return exercise.fieldSizes.some((f) => fieldFits(f, room));
}

/** FR-07a: the number of children lies within min–max of the source. */
export function fitsCount(exercise: Pick<Exercise, 'playersMin' | 'playersMax'>, count: number): boolean {
  return count >= exercise.playersMin && count <= exercise.playersMax;
}

/** FR-07: a and c (b fell away with B77/B81). */
export function fitsExercise(exercise: Exercise, count: number, room: FieldSize): boolean {
  return fitsCount(exercise, count) && fitsRoom(exercise, room);
}

/** Sum of all planned durations: the total shown in S3 and S2b (FR-10, B160). */
export function totalSeconds(t: Pick<Training, 'blocks' | 'match'>): number {
  return t.blocks.reduce((sum, b) => sum + b.durationSeconds, t.match.durationSeconds);
}

/** Smallest field size in a list of exercises, by area (for S3-M, ontwerp §8 A8). */
export function smallestFieldSize(exercises: Exercise[]): FieldSize | null {
  let best: FieldSize | null = null;
  for (const e of exercises) {
    for (const f of e.fieldSizes ?? []) {
      if (best === null || f.length * f.width < best.length * best.width) best = f;
    }
  }
  return best;
}

/** Type guard for stored or user-chosen counts (FR-05). */
export function isChildCount(n: unknown): n is ChildCount {
  return n === 4 || n === 5 || n === 6 || n === 7 || n === 8;
}
