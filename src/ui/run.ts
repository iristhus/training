// Execution mode (step 8): the active training, the ticker, signals, and saving (architectuur §5;
// B44, B47, B57, B63, B71, B83, B93, B100). The timer itself is the pure core (core/timer).
import { reactive, toRaw } from 'vue';
import type { Router } from 'vue-router';
import type { ActiveSession, BundledExercise, BundledMatch, ChildCount, Training } from '../core/model/types';
import { BLOCK_KEYS } from '../core/model/types';
import {
  advance,
  changeCount,
  isOver,
  liveEnd,
  next as nextSegment,
  pause as pauseTimer,
  resume as resumeTimer,
  start,
  state as timerState,
  undo as undoNext,
  type Undo,
} from '../core/timer/timer';
import { holdScreenOn, releaseScreen } from '../device/wakeLock';
import { signal, unlockSound } from '../device/signal';
import { app, catalog, firstTap, setPendingCount, store } from './state';

/** What S11b shows after the training (K13); not stored. */
export interface Done {
  snapshot: Training;
  countToday: ChildCount;
  skipped: number;
}

export const run = reactive({
  active: store.loadActive() as ActiveSession | null,
  now: Date.now(),
  /** "Volgende" can be undone for 5 s (K10). */
  undo: null as Undo | null,
  done: null as Done | null,
  /** "Er loopt nog een training" (B105): shown at "▶ Start" only (F4-04 open). */
  confirmRunning: false,
  /** Debug line for the measuring point of B87 (hidden; see debug.ts). */
  tapAt: null as number | null,
});

let router: Router | null = null;

/** The exercises used, plus the match, as a copy with SVG (architectuur §3.3, R10). */
function exercisesFor(t: Training): (BundledExercise | BundledMatch)[] {
  const used = BLOCK_KEYS.map((k) => catalog.exercises.find((e) => e.id === t.segments[k].exerciseId)).filter(
    (e): e is BundledExercise => e !== undefined,
  );
  const out: (BundledExercise | BundledMatch)[] = [...new Set(used)].map((e) => toRaw(e));
  return [...out, toRaw(catalog.match)];
}

function save(): void {
  if (run.active) store.saveActive(toRaw(run.active));
  app.storageFailed = store.writeFailed;
}

/** The tap on "▶ Start" or "▶ Doorgaan": sound and screen-on need a user gesture (architectuur §5.1, §5.2). */
function inTap(): void {
  firstTap();
  unlockSound();
  holdScreenOn();
}

/** "▶ Start" in S2b or S3 (B50: one tap, no intermediate screen). */
export function startTraining(): void {
  inTap();
  run.tapAt = performance.now();
  const existing = store.loadActive();
  if (existing && !isOver(existing, Date.now())) {
    run.active = existing;
    run.confirmRunning = true; // architectuur §5.3 case 1
    return;
  }
  begin();
}

function begin(): void {
  const t = app.lastTraining;
  if (!t) return;
  const raw = toRaw(t) as Training;
  run.active = start(raw, exercisesFor(raw), app.pendingCount ?? raw.childCount, Date.now());
  setPendingCount(null); // B120: the number moves into the run
  run.undo = null;
  run.done = null;
  run.confirmRunning = false;
  save();
  void router?.push('/uitvoeren');
}

/** Dialog "Er loopt nog een training": stop the running one and start the new one (B105). */
export function stopAndStartAgain(): void {
  store.clearActive();
  run.active = null;
  begin();
}

/** Dialog "Nee, ga door" and S12 "▶ Doorgaan": back to the timer of the running training. */
export function continueRunning(): void {
  inTap();
  run.confirmRunning = false;
  void router?.push('/uitvoeren');
}

/** "Stop training" (S7c, after confirmation) and S12 "Stoppen": only the run is cleared (B71, B93). */
export function stopTraining(): void {
  store.clearActive();
  run.active = null;
  run.undo = null;
  setPendingCount(null); // B93, B120
  run.confirmRunning = false;
  releaseScreen();
  void router?.push('/');
}

export function togglePause(): void {
  if (!run.active) return;
  const now = Date.now();
  run.active = run.active.pausedAt === null ? pauseTimer(toRaw(run.active), now) : resumeTimer(toRaw(run.active), now);
  save();
}

/** "Volgende" (FR-19): no confirmation, 5 s "Ongedaan maken" (K10). No signal: the trainer tapped. */
export function nextSegmentNow(): void {
  if (!run.active) return;
  const r = nextSegment(toRaw(run.active), Date.now());
  run.active = r.active;
  run.undo = r.undo;
  save();
  if (timerState(r.active, Date.now()).finished) finish(false);
}

export function undoLast(): void {
  if (!run.undo) return;
  const back = undoNext(run.undo, Date.now());
  run.undo = null;
  if (!back) return;
  run.active = back;
  run.done = null;
  holdScreenOn(); // finish() released it; the closing runs again (this is a tap)
  save();
  void router?.push('/uitvoeren');
}

/** S6: the number for today only (B83, B93). Before "▶ Start" it waits for the start. */
export function setCountToday(n: ChildCount): void {
  if (run.active) {
    run.active = changeCount(toRaw(run.active), n);
    save();
  } else {
    setPendingCount(n);
  }
}

/** The number in force today: the run's, or the one chosen before the start, or the training's. */
export function countToday(): ChildCount | null {
  return run.active?.countToday ?? app.pendingCount ?? app.lastTraining?.childCount ?? null;
}

/** End of the training: S11b with the run cleared; the last training stays (B71) with its own number (B83). */
function finish(live: boolean): void {
  const a = run.active;
  if (!a) return;
  if (live) signal(app.settings); // B44: also at the end of the closing (§5.3 case 4)
  run.done = { snapshot: a.snapshot, countToday: a.countToday, skipped: a.skipped };
  store.clearActive();
  setPendingCount(null); // B93, B120: after finishing the training's own number applies again
  run.active = null;
  releaseScreen();
  void router?.push('/klaar');
}

/** B100 case 2 and B105: the training ended while the app was not in view → close silently, start screen. */
function closeSilently(): void {
  store.clearActive();
  setPendingCount(null);
  run.active = null;
  run.undo = null;
  releaseScreen();
  void router?.push('/');
}

/** Called about 4 times a second while visible, and on every visibility change (architectuur §5.3). */
export function tick(): void {
  const now = Date.now();
  run.now = now;
  if (run.undo && now > run.undo.until) run.undo = null;
  if (!run.active) return;
  const adv = advance(toRaw(run.active), now);
  const live = document.visibilityState === 'visible' ? liveEnd(adv, now) : null;
  if (adv.active !== toRaw(run.active)) {
    run.active = adv.active;
    save();
  }
  if (timerState(adv.active, now).finished) {
    if (live) finish(true);
    else closeSilently();
    return;
  }
  if (live) signal(app.settings);
}

/** App start: an active training that is not over yet → S12; one that is over → cleared silently (B100). */
export function initRun(r: Router): string | null {
  router = r;
  setInterval(() => {
    if (document.visibilityState === 'visible') tick();
  }, 250);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden')
      save(); // Page Lifecycle advice (§5.3)
    else tick();
  });
  window.addEventListener('pagehide', save);
  const a = run.active;
  if (!a) return null;
  if (isOver(a, Date.now())) {
    store.clearActive();
    run.active = null;
    return null;
  }
  return '/doorgaan';
}
