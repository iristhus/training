// Derived view data for the execution screens: names and durations from the snapshot (R10).
import { computed } from 'vue';
import type { BundledExercise, BundledMatch, SegmentKey } from '../core/model/types';
import { SEGMENT_ORDER } from '../core/model/types';
import { state as timerState } from '../core/timer/timer';
import { matchSetup } from '../core/check/check';
import { run } from './run';
import { SEGMENT_LABEL, T } from './texts.nl';

export const timer = computed(() => (run.active ? timerState(run.active, run.now) : null));

export function exerciseOf(key: SegmentKey): BundledExercise | null {
  const a = run.active;
  if (!a || (key !== 'block1' && key !== 'block2' && key !== 'block3')) return null;
  const id = a.snapshot.segments[key].exerciseId;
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
  if (key === 'block1' || key === 'block2' || key === 'block3') return exerciseOf(key)?.name ?? T.notInCatalogName;
  return SEGMENT_LABEL[key];
}

export const durationOf = (key: SegmentKey) => (run.active ? run.active.snapshot.segments[key].durationSeconds : 0);

/** The next block or the match after a changeover (S11a, B53). */
export function nextPlayable(key: SegmentKey): SegmentKey | null {
  const i = SEGMENT_ORDER.indexOf(key);
  return SEGMENT_ORDER.slice(i + 1).find((k) => k.startsWith('block') || k === 'match') ?? null;
}
