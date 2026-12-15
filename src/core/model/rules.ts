// Shared rules of the domain. One place per rule, with its FR/B number (bouwplan §6.2).
import type { ChildCount, Exercise, FieldSize, Segments } from './types';
import { MATCH_SECONDS, SEGMENT_ORDER } from './types';

/** Standard room, first time and for the catalog count (FR-16, B21; B93). */
export const DEFAULT_ROOM: FieldSize = { length: 34, width: 25 };

/** Planned total of a training (H1, B08). */
export const TOTAL_SECONDS = 60 * 60;
/** Upper limit of a practice block (B15-1). */
export const BLOCK_MAX_SECONDS = 10 * 60;
/** Steppers change a duration per minute (B54, K02); the match has no stepper (B75). */
export const STEP_SECONDS = 60;

/** Standard distribution of FR-10 (B08, B34): 3 x 10 + 3 x 2 + 5 + 15 + 4 = 60 min. */
export const STANDARD_DURATIONS: { readonly [K in keyof Segments]: number } = {
  block1: 600,
  changeover1: 120,
  block2: 600,
  drinkBreak: 300,
  changeover2: 120,
  block3: 600,
  changeover3: 120,
  match: MATCH_SECONDS,
  closing: 240,
};

/** Minimum number of fitting exercises per number of children in the catalog (B82, B93, AC-50). */
export const CATALOG_MINIMUM: { readonly [K in ChildCount]: number } = { 4: 3, 5: 6, 6: 6, 7: 3, 8: 3 };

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

/** Sum of all planned durations. */
export function totalSeconds(segments: Segments): number {
  return SEGMENT_ORDER.reduce((sum, key) => sum + segments[key].durationSeconds, 0);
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
