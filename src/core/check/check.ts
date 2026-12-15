// Check of a training (FR-13, FR-14; architectuur §3.4). Pure: recomputed after every change.
// Two levels (R04): 'warning' (W3, W4, W5, W7; counts for AC-19) and 'info'.
// Fell away: W1 with the fixed 60 minutes (B160), W6 and all equipment rules (B77, B81), W2 with the
// drink break (B139). Back: W3, the match shorter than 15 min (B162, H3).
import type {
  BlockKey,
  ChildCount,
  Exercise,
  FieldSize,
  MatchExercise,
  MatchSetup,
  SegmentKey,
  Training,
} from '../model/types';
import { blockKey } from '../model/types';
import { BLOCK_MAX_SECONDS, fieldFits, fitsCount, fitsRoom, MATCH_MIN_SECONDS } from '../model/rules';

export interface CheckCatalog {
  exercises: Exercise[];
  match: MatchExercise;
}

export type Finding =
  // ---- warnings (FR-13)
  | { level: 'warning'; code: 'W3'; segment: 'match'; durationSeconds: number } // H3, B162
  | { level: 'warning'; code: 'W4'; segment: BlockKey; durationSeconds: number } // B15-1
  | { level: 'warning'; code: 'W5'; segment: BlockKey | 'match'; min: number; max: number; count: number } // FR-07a
  | { level: 'warning'; code: 'W7'; segment: BlockKey | 'match'; fields: FieldSize[]; room: FieldSize } // FR-07c, B36, FR-14
  // ---- info
  | { level: 'info'; code: 'shortGames'; segment: 'match' } // FR-08, B28, AC-23
  | { level: 'info'; code: 'noFieldSize'; segment: BlockKey } // B52, B59
  | { level: 'info'; code: 'swapTip'; segment: 'match' } // B75: tip at 5 and 7 children
  | { level: 'info'; code: 'notInCatalog'; segment: BlockKey; exerciseId: string }; // architectuur §3.5

export type FindingCode = Finding['code'];

/** The match setup for a number of children (FR-08, B39). */
export function matchSetup(match: MatchExercise, count: ChildCount): MatchSetup {
  const setup = match.setups.find((s) => s.childCount === count);
  if (!setup) throw new Error(`Geen partij-indeling voor ${count} kinderen`);
  return setup;
}

/**
 * Warnings for one exercise in one block, at a number of children and a room: W5 and W7.
 * Also the basis of "Past" / "Met waarschuwing" in the replace panel (K04, AC-29).
 */
export function exerciseWarnings(exercise: Exercise, segment: BlockKey, count: ChildCount, room: FieldSize): Finding[] {
  const out: Finding[] = [];
  if (!fitsCount(exercise, count)) {
    out.push({ level: 'warning', code: 'W5', segment, min: exercise.playersMin, max: exercise.playersMax, count });
  }
  // AC-27: fits if one variant fits in one orientation; no field size never falls out (B52).
  if (!fitsRoom(exercise, room)) {
    out.push({ level: 'warning', code: 'W7', segment, fields: exercise.fieldSizes ?? [], room });
  }
  return out;
}

/** "Met waarschuwing" = at least one warning for this exercise (architectuur §3.4, K04). */
export function fitsWithoutWarning(exercise: Exercise, count: ChildCount, room: FieldSize): boolean {
  return exerciseWarnings(exercise, 'block1', count, room).length === 0;
}

export function check(training: Training, room: FieldSize, count: ChildCount, catalog: CheckCatalog): Finding[] {
  const findings: Finding[] = [];

  // Order as in S4: the exercise blocks, then the match. No total check any more (B160).
  for (const [i, block] of training.blocks.entries()) {
    const key = blockKey(i);
    // W4 (B15-1): a block longer than 10:00.
    if (block.durationSeconds > BLOCK_MAX_SECONDS) {
      findings.push({ level: 'warning', code: 'W4', segment: key, durationSeconds: block.durationSeconds });
    }
    const exercise = catalog.exercises.find((e) => e.id === block.exerciseId && e.active);
    if (!exercise) {
      findings.push({ level: 'info', code: 'notInCatalog', segment: key, exerciseId: block.exerciseId });
      continue;
    }
    findings.push(...exerciseWarnings(exercise, key, count, room));
    if (exercise.fieldSizes === null) findings.push({ level: 'info', code: 'noFieldSize', segment: key });
    // FR-11 (source duration) fell away with W-03 (B145): the app no longer shows it.
  }

  // Match (FR-08): W3 on its duration (H3, B162; not W4, B162), W5 on the source range, W7 on the field
  // of the setup (FR-14, B36, B39).
  if (training.match.durationSeconds < MATCH_MIN_SECONDS) {
    findings.push({ level: 'warning', code: 'W3', segment: 'match', durationSeconds: training.match.durationSeconds });
  }
  const match = catalog.match;
  if (!fitsCount(match, count)) {
    findings.push({
      level: 'warning',
      code: 'W5',
      segment: 'match',
      min: match.playersMin,
      max: match.playersMax,
      count,
    });
  }
  const setup = match.setups.find((x) => x.childCount === count);
  if (setup) {
    if (!fieldFits(setup.field, room)) {
      findings.push({ level: 'warning', code: 'W7', segment: 'match', fields: [setup.field], room });
    }
    if (setup.swapTip) findings.push({ level: 'info', code: 'swapTip', segment: 'match' });
  }
  findings.push({ level: 'info', code: 'shortGames', segment: 'match' });

  return findings;
}

export const warnings = (findings: Finding[]) => findings.filter((f) => f.level === 'warning');

/** Findings that belong to one segment (K07: the same warning also at the segment). */
export const findingsFor = (findings: Finding[], segment: SegmentKey) => findings.filter((f) => f.segment === segment);
