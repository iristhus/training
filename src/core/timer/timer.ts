// Timer (FR-19, B47, B57, B75; architectuur §5.3). "The timer computes, it does not count":
// the state follows from the ActiveSession and the clock passed in. No Date.now() here (step 4 DoD).
// The match is one block of 900 s without a swap moment (B75).
import type { ActiveSession, BundledExercise, BundledMatch, ChildCount, SegmentKey, Training } from '../model/types';
import { segmentOrder, TRAINING_SCHEMA } from '../model/types';

/**
 * "Volgende" while paused keeps the pause in the next segment (T-1, approved with B127).
 * Set to false to let "Volgende" resume the timer instead.
 */
export const NEXT_KEEPS_PAUSE = true;

/** "Volgende" can be undone for 5 s (K10). */
export const UNDO_MS = 5000;

/** Durations in the order of FR-09: the exercise blocks, then the match (W-04: no closing, B160). */
export const durationsMs = (t: Training): number[] => [
  ...t.blocks.map((b) => b.durationSeconds * 1000),
  t.match.durationSeconds * 1000,
];

export interface TimerState {
  /** 0..n − 1 (segmentOrder); n = finished. */
  index: number;
  key: SegmentKey | null;
  nextKey: SegmentKey | null;
  elapsedMs: number;
  durationMs: number;
  remainingMs: number;
  /** Remaining time of the whole training, including the current segment. */
  totalRemainingMs: number;
  paused: boolean;
  finished: boolean;
}

/** Next segment with a duration > 0 after index i (a segment of 0 min is skipped, B100 case 6). */
function nextNonEmpty(d: number[], i: number): number {
  let j = i + 1;
  while (j < d.length && d[j] === 0) j++;
  return j;
}

export interface Advance {
  active: ActiveSession;
  /** Segments of more than 0 min that ended by running out (B44: a signal; B100: 0 min is silent). */
  ended: SegmentKey[];
  /** For each entry of `ended`: the moment (epoch ms) it ended. */
  endedAt: number[];
}

/**
 * A segment end counts as "live" only if it happened within this window before now. Anything
 * older was caught up after the page was hidden or frozen and gets no signal (B63: never replayed).
 */
export const LIVE_END_MS = 2000;

/** The segment that ended just now (signal, B44), or null when nothing ended live (B63). */
export function liveEnd(adv: Advance, now: number): SegmentKey | null {
  const i = adv.endedAt.length - 1;
  return i >= 0 && now - adv.endedAt[i] <= LIVE_END_MS ? adv.ended[i] : null;
}

/**
 * Catch up (B47): move past every segment whose time is up. Returns the normalised session and the
 * segments that ended. The caller decides about a signal (only when visible, B63; not replayed).
 */
export function advance(active: ActiveSession, now: number): Advance {
  const d = durationsMs(active.snapshot);
  const order = segmentOrder(active.snapshot);
  let { currentIndex: i, segmentStartedAt: start } = active;
  const ended: SegmentKey[] = [];
  const endedAt: number[] = [];
  const at = active.pausedAt ?? now;
  while (i < d.length && at - start >= d[i]) {
    if (d[i] > 0) {
      ended.push(order[i]);
      endedAt.push(start + d[i]);
    }
    start += d[i];
    i++;
  }
  if (i === active.currentIndex) return { active, ended, endedAt };
  return { active: { ...active, currentIndex: i, segmentStartedAt: start }, ended, endedAt };
}

/** state(active, now): the stand of the timer at a moment (architectuur §5.3). */
export function state(active: ActiveSession, now: number): TimerState {
  const a = advance(active, now).active;
  const d = durationsMs(a.snapshot);
  const finished = a.currentIndex >= d.length;
  const paused = a.pausedAt !== null;
  if (finished) {
    return {
      index: d.length,
      key: null,
      nextKey: null,
      elapsedMs: 0,
      durationMs: 0,
      remainingMs: 0,
      totalRemainingMs: 0,
      paused,
      finished,
    };
  }
  const elapsedMs = (a.pausedAt ?? now) - a.segmentStartedAt;
  const durationMs = d[a.currentIndex];
  const remainingMs = durationMs - elapsedMs;
  const after = d.slice(a.currentIndex + 1).reduce((s, x) => s + x, 0);
  const n = nextNonEmpty(d, a.currentIndex);
  const order = segmentOrder(a.snapshot);
  return {
    index: a.currentIndex,
    key: order[a.currentIndex],
    nextKey: n < d.length ? order[n] : null,
    elapsedMs,
    durationMs,
    remainingMs,
    totalRemainingMs: remainingMs + after,
    paused,
    finished,
  };
}

/** "Start": a snapshot of the training and the exercises used (architectuur §3.3, R10). */
export function start(
  snapshot: Training,
  exercises: (BundledExercise | BundledMatch)[],
  countToday: ChildCount,
  now: number,
): ActiveSession {
  return {
    schemaVersion: TRAINING_SCHEMA,
    snapshot: structuredClone(snapshot),
    exercises: structuredClone(exercises),
    countToday,
    currentIndex: 0,
    segmentStartedAt: now,
    pausedAt: null,
    skipped: 0,
  };
}

export function pause(active: ActiveSession, now: number): ActiveSession {
  const a = advance(active, now).active;
  if (a.pausedAt !== null || a.currentIndex >= durationsMs(a.snapshot).length) return a;
  return { ...a, pausedAt: now };
}

/** Resume: the segment start moves forward by the length of the pause (§5.3). */
export function resume(active: ActiveSession, now: number): ActiveSession {
  if (active.pausedAt === null) return active;
  return { ...active, segmentStartedAt: active.segmentStartedAt + (now - active.pausedAt), pausedAt: null };
}

export interface Undo {
  previous: ActiveSession;
  until: number;
}

/**
 * "Volgende": skip the rest of the current segment (FR-19), count it as skipped (K13), keep the
 * previous stand for 5 s (K10). A paused timer stays paused in the next segment.
 */
export function next(active: ActiveSession, now: number): { active: ActiveSession; undo: Undo } {
  const a = advance(active, now).active;
  const d = durationsMs(a.snapshot);
  if (a.currentIndex >= d.length) return { active: a, undo: { previous: a, until: now + UNDO_MS } };
  const i = nextNonEmpty(d, a.currentIndex);
  const moved: ActiveSession = {
    ...a,
    currentIndex: i,
    segmentStartedAt: now,
    pausedAt: a.pausedAt !== null && NEXT_KEEPS_PAUSE ? now : null,
    skipped: a.skipped + 1,
  };
  return { active: moved, undo: { previous: a, until: now + UNDO_MS } };
}

/** Undo "Volgende" within 5 s (K10): as if it was not pressed; the clock kept running. */
export function undo(u: Undo, now: number): ActiveSession | null {
  return now <= u.until ? u.previous : null;
}

/** S6: a changed number applies only to this run (B83, B93); the snapshot keeps the original. */
export function changeCount(active: ActiveSession, count: ChildCount): ActiveSession {
  return { ...active, countToday: count };
}

/**
 * B100 case 2: opened after the training is over by the clock → no "Doorgaan waar je was?";
 * the caller clears the active session silently.
 */
// T-2 (approved with B127): a training paused days ago is by the clock not over, so S12 is shown.
// An age limit would be one extra condition here.
export const isOver = (active: ActiveSession, now: number) => state(active, now).finished;
