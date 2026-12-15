// FR-22, B159, B163, AC-58: a training or running training stored before W-04 (schema 2) is converted
// without loss, not discarded. Schema 2 lives only here. Pure functions (no clock, no randomness).
import type { ActiveSession, Block, ChildCount, Training } from './types';
import { CHILD_COUNTS, TRAINING_SCHEMA } from './types';

/** Schema 2 (W-02, B139): four exercise blocks, the match of 15 min and the closing. */
export interface TrainingV2 {
  schemaVersion: 2;
  childCount: ChildCount;
  segments: {
    block1: Block;
    block2: Block;
    block3: Block;
    block4: Block;
    match: { durationSeconds: number };
    closing: { durationSeconds: number };
  };
  createdAt: string;
}
export interface ActiveSessionV2 extends Omit<ActiveSession, 'schemaVersion' | 'snapshot'> {
  schemaVersion: 2;
  snapshot: TrainingV2;
}

const V2_BLOCKS = ['block1', 'block2', 'block3', 'block4'] as const;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isDur = (x: unknown) => isObj(x) && typeof x.durationSeconds === 'number' && x.durationSeconds >= 0;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function isTrainingV2(x: unknown): x is TrainingV2 {
  if (!isObj(x) || x.schemaVersion !== 2 || typeof x.createdAt !== 'string') return false;
  if (!(CHILD_COUNTS as readonly unknown[]).includes(x.childCount)) return false;
  const s = x.segments;
  if (!isObj(s) || !isDur(s.match) || !isDur(s.closing)) return false;
  return V2_BLOCKS.every((k) => isDur(s[k]) && typeof (s[k] as Record<string, unknown>).exerciseId === 'string');
}

export function isActiveSessionV2(x: unknown): x is ActiveSessionV2 {
  return (
    isObj(x) &&
    x.schemaVersion === 2 &&
    isTrainingV2(x.snapshot) &&
    Array.isArray(x.exercises) &&
    (CHILD_COUNTS as readonly unknown[]).includes(x.countToday) &&
    Number.isInteger(x.currentIndex) &&
    isNum(x.segmentStartedAt) &&
    (x.pausedAt === null || isNum(x.pausedAt)) &&
    Number.isInteger(x.skipped)
  );
}

/**
 * Schema 2 → 3 (B159, AC-58): the four exercise blocks keep exercise, duration and order; the match keeps
 * its duration and stays last; the closing falls away (B160). So a converted training has 5 blocks.
 */
export function trainingV2toV3(t: TrainingV2): Training {
  const s = t.segments;
  return {
    schemaVersion: TRAINING_SCHEMA,
    childCount: t.childCount,
    createdAt: t.createdAt,
    blocks: V2_BLOCKS.map((k) => ({ exerciseId: s[k].exerciseId, durationSeconds: s[k].durationSeconds })),
    match: { durationSeconds: s.match.durationSeconds },
  };
}

/**
 * A running training (B163): indexes 0–4 (blocks 1–4, the match) stay the same, with their timing, so
 * "Doorgaan waar je was?" shows the same stand (AC-58). In the closing (5) or finished (6): finished (5),
 * because the closing no longer exists; the caller then closes it silently (B100).
 */
export function activeSessionV2toV3(a: ActiveSessionV2): ActiveSession {
  const snapshot = trainingV2toV3(a.snapshot);
  return {
    schemaVersion: TRAINING_SCHEMA,
    snapshot,
    exercises: a.exercises,
    countToday: a.countToday,
    currentIndex: Math.min(a.currentIndex, snapshot.blocks.length + 1),
    segmentStartedAt: a.segmentStartedAt,
    pausedAt: a.pausedAt,
    skipped: a.skipped,
  };
}
