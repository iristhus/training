// App state for the preparation screens (step 5). One reactive object; every change to settings
// or the last training is written to localStorage at once (K28, B71); there is no "Opslaan".
import { computed, reactive, toRaw } from 'vue';
import catalog from 'virtual:catalog';
import type {
  BlockKey,
  ChildCount,
  FieldSize,
  LastTraining,
  SegmentKey,
  Settings,
  Training,
} from '../core/model/types';
import { BLOCK_KEYS } from '../core/model/types';
import { check, type Finding, warnings } from '../core/check/check';
import { fittingExercises, makeProposal } from '../core/proposal/proposal';
import { seededRng } from '../core/proposal/rng';
import { STANDARD_DURATIONS } from '../core/model/rules';
import { AppStore } from '../store/storage';
import { askPersistOnce } from '../store/persist';

export { catalog };

/** The one storage layer of the app (also used by the run controller, run.ts). */
export const store = AppStore.browser();

export const app = reactive({
  settings: store.loadSettings() as Settings,
  lastTraining: store.loadLastTraining() as LastTraining | null,
  /** Result of the last failed proposal, for S3-M (FR-23 rule 1). Not stored. */
  noProposal: null as null | {
    reason: 'room' | 'count';
    count: ChildCount;
    room: FieldSize;
    smallestField: FieldSize | null;
  },
  /**
   * Number for today chosen in S6 before "▶ Start" (B83), remembered under its own key for the same
   * local date (B120). Cleared when the training is replaced or its own number changes, at the start
   * (it moves into the run), and after finishing or stopping.
   */
  pendingCount: store.loadCountToday(localDate()) as ChildCount | null,
  /** A write failed or storage is blocked (architectuur §2.2). */
  storageFailed: store.writeFailed,
  /** "Instellingen worden op deze telefoon niet onthouden": shown once. */
  storageWarningShown: false,
});

export function saveSettings(): void {
  store.saveSettings(app.settings);
  app.storageFailed = store.writeFailed;
}

function saveTraining(t: Training): void {
  const prev = app.lastTraining;
  if (!prev || prev.createdAt !== t.createdAt || prev.childCount !== t.childCount) setPendingCount(null);
  app.lastTraining = t;
  store.saveLastTraining(t);
  app.storageFailed = store.writeFailed;
}

/** Change the training in place and remember it at once (B71, K28). */
export function updateTraining(mutate: (t: Training) => void): void {
  if (!app.lastTraining) return;
  const t = structuredClone(toRaw(app.lastTraining)) as Training;
  mutate(t);
  saveTraining(t);
}

/** B120: set or clear the number for today (before the start), and remember it. */
export function setPendingCount(n: ChildCount | null): void {
  app.pendingCount = n;
  if (n === null) store.clearCountToday();
  else store.saveCountToday(n, localDate());
  app.storageFailed = store.writeFailed;
}

/** Local date "YYYY-MM-DD" (R06: local, not UTC). */
export function localDate(d = new Date()): string {
  return localStamp(d).slice(0, 10);
}

/** Local date and time "YYYY-MM-DD HH:MM" (R06: local, not UTC). */
export function localStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** The first tap: ask for persistent storage once (architectuur §2.2). */
export function firstTap(): void {
  askPersistOnce();
}

/**
 * "Maak voorstel" / "Nieuw voorstel" (FR-06, FR-23). On success the proposal replaces the last
 * training (B71); on FR-23 rule 1 nothing is replaced and S3-M gets its data (K30).
 */
export function propose(count: ChildCount, previous?: Training): boolean {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const r = makeProposal({
    count,
    room: app.settings.room,
    exercises: catalog.exercises,
    rng: seededRng(seed),
    previous,
    createdAt: localStamp(),
  });
  if (r.kind === 'none') {
    app.noProposal = { reason: r.reason, count, room: { ...app.settings.room }, smallestField: r.smallestField };
    return false;
  }
  app.noProposal = null;
  saveTraining(r.training);
  return true;
}

/** K08: back to the standard distribution of FR-10, keeping the chosen exercises. */
export function restoreStandard(): void {
  updateTraining((t) => {
    for (const key of Object.keys(STANDARD_DURATIONS) as SegmentKey[]) {
      (t.segments[key] as { durationSeconds: number }).durationSeconds = STANDARD_DURATIONS[key];
    }
  });
}

export function isStandard(t: Training): boolean {
  return (Object.keys(STANDARD_DURATIONS) as SegmentKey[]).every(
    (k) => t.segments[k].durationSeconds === STANDARD_DURATIONS[k],
  );
}

export const findings = computed<Finding[]>(() =>
  app.lastTraining ? check(app.lastTraining, app.settings.room, app.lastTraining.childCount, catalog) : [],
);
export const warningList = computed(() => warnings(findings.value));

export const exerciseById = (id: string) => catalog.exercises.find((e) => e.id === id && e.active) ?? null;

/**
 * K31: a block repeats an earlier block because fewer than 3 exercises fit (FR-23 rule 2).
 * Derived, not stored: only when the repetition is explained by too few fitting exercises.
 */
export function repeatOf(t: Training, block: BlockKey): { sameAs: BlockKey; fitting: number } | null {
  const i = BLOCK_KEYS.indexOf(block);
  const id = t.segments[block].exerciseId;
  const first = BLOCK_KEYS.findIndex((k) => t.segments[k].exerciseId === id);
  if (first >= i) return null;
  const fitting = fittingExercises(catalog.exercises, t.childCount, app.settings.room).length;
  return fitting < 3 ? { sameAs: BLOCK_KEYS[first], fitting } : null;
}
