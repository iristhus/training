// Derived view data for the execution screens: names and durations from the snapshot (R10).
import { computed } from 'vue';
import type { BlockKey, BundledExercise, BundledMatch, SegmentKey } from '../core/model/types';
import { state as timerState } from '../core/timer/timer';
import { matchSetup } from '../core/check/check';
import { run } from './run';
import { SEGMENT_LABEL, T } from './texts.nl';

export const timer = computed(() => (run.active ? timerState(run.active, run.now) : null));

export function exerciseOf(key: SegmentKey): BundledExercise | null {
  const a = run.active;
  if (!a || !key.startsWith('block')) return null;
  const id = a.snapshot.segments[key as BlockKey].exerciseId;
  return (a.exercises.find((e) => e.id === id && e.kind === 'exercise') as BundledExercise | undefined) ?? null;
}

export function matchOf(): BundledMatch | null {
  return (run.active?.exercises.find((e) => e.kind === 'match') as BundledMatch | undefined) ?? null;
}

export function setupToday() {
  const m = matchOf();
  return m && run.active ? matchSetup(m, run.active.countToday) : null;
}

/** The big name under "NU · …" (S7, S8). */
export function nameOf(key: SegmentKey): string {
  if (key === 'match') {
    const s = setupToday();
    return s ? `${s.teamA} tegen ${s.teamB}` : SEGMENT_LABEL.match;
  }
  if (key.startsWith('block')) return exerciseOf(key)?.name ?? T.notInCatalogName;
  return SEGMENT_LABEL[key];
}

export const durationOf = (key: SegmentKey) => (run.active ? run.active.snapshot.segments[key].durationSeconds : 0);
