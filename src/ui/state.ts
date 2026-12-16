// App state for the preparation screens (step 5). One reactive object; every change to settings
// or the last training is written to localStorage at once (K28, B71); there is no "Opslaan".
import { computed, reactive, toRaw } from 'vue';
import catalog from 'virtual:catalog';
import type { BlockKey, ChildCount, FieldSize, LastTraining, Settings, Training } from '../core/model/types';
import { BLOCK_COUNT_MAX, blockIndex, blockKey } from '../core/model/types';
import { check, type Finding, warnings } from '../core/check/check';
import { addBlock, clampBlockCount, fittingExercises, makeProposal, removeBlock } from '../core/proposal/proposal';
import { seededRng, type Rng } from '../core/proposal/rng';
import { BLOCK_SECONDS, MATCH_SECONDS } from '../core/model/rules';
import { AppStore } from '../store/storage';
import { askPersistOnce } from '../store/persist';

export { catalog };

/** The one storage layer of the app (also used by the run controller, run.ts). */
export const store = AppStore.browser();

export const app = reactive({
  settings: store.loadSettings() as Settings,
  lastTraining: store.loadLastTraining() as LastTraining | null,
  /** B177: a number chosen on the start screen, not yet used; survives navigation, not stored. */
  chosenCount: null as ChildCount | null,
  /** B167: the last chosen number of blocks (1–6, incl. the match), for "Maak training"; first time 4. */
  blockCount: store.loadBlockCount(),
  /** Result of the last failed proposal, for S3-M (FR-23 rule 1). Not stored. */
  noProposal: null as null | {
    reason: 'room' | 'count';
    count: ChildCount;
    room: FieldSize;
    smallestField: FieldSize | null;
  },
  /**
   * Number for today chosen in S6 before "Start" (B83), remembered under its own key for the same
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

/** A fresh seeded random source for the proposer (the core has no Math.random, P17). */
function freshRng(): Rng {
  return seededRng((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
}

/**
 * "Maak training" / "Nieuwe training" (FR-06, FR-23, B159). On success the training replaces the last
 * training (B71); on FR-23 rule 1 nothing is replaced and S3-M gets its data (K30).
 * Number of blocks (B167): "Maak training" uses the last choice; "Nieuwe training" the number of the
 * current training (so AC-47 compares like with like).
 */
export function propose(count: ChildCount, previous?: Training): boolean {
  const r = makeProposal({
    count,
    room: app.settings.room,
    blockCount: previous ? previous.blocks.length + 1 : app.blockCount,
    exercises: catalog.exercises,
    rng: freshRng(),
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

/** B167: remember the chosen number of blocks for the next "Maak training". */
function rememberBlockCount(n: number): void {
  app.blockCount = clampBlockCount(n);
  store.saveBlockCount(app.blockCount);
  app.storageFailed = store.writeFailed;
}

/**
 * The block stepper in S3 (K41, B167): + adds an exercise block of 10 min before the match (FR-23),
 * − removes the last exercise block. The match stays last. The new number is remembered.
 */
export function changeBlockCount(delta: 1 | -1): void {
  const t = app.lastTraining;
  if (!t) return;
  const raw = structuredClone(toRaw(t)) as Training;
  const changed =
    delta > 0
      ? addBlock(raw, {
          count: raw.childCount,
          room: app.settings.room,
          exercises: catalog.exercises,
          rng: freshRng(),
        })
      : removeBlock(raw);
  if (!changed) return;
  saveTraining(changed);
  rememberBlockCount(changed.blocks.length + 1);
}

/** "+" is possible: fewer than 6 blocks and at least one fitting exercise (PM, provisional). */
export function canAddBlock(t: Training): boolean {
  return (
    t.blocks.length + 1 < BLOCK_COUNT_MAX &&
    fittingExercises(catalog.exercises, t.childCount, app.settings.room).length > 0
  );
}

/** K08: back to the standard distribution of FR-10 (10 min per exercise block, match 15), same blocks. */
export function restoreStandard(): void {
  updateTraining((t) => {
    t.blocks.forEach((b) => (b.durationSeconds = BLOCK_SECONDS));
    t.match.durationSeconds = MATCH_SECONDS;
  });
}

export function isStandard(t: Training): boolean {
  return t.blocks.every((b) => b.durationSeconds === BLOCK_SECONDS) && t.match.durationSeconds === MATCH_SECONDS;
}

export const findings = computed<Finding[]>(() =>
  app.lastTraining ? check(app.lastTraining, app.settings.room, app.lastTraining.childCount, catalog) : [],
);
export const warningList = computed(() => warnings(findings.value));

export const exerciseById = (id: string) => catalog.exercises.find((e) => e.id === id && e.active) ?? null;

/**
 * K31: a block repeats an earlier block because fewer exercises fit than there are exercise blocks
 * (FR-23 rule 2, B166). Derived, not stored: only when the repetition is explained by too few to choose.
 */
export function repeatOf(t: Training, block: BlockKey): { sameAs: BlockKey; fitting: number } | null {
  const i = blockIndex(block);
  const id = t.blocks[i]?.exerciseId;
  const first = t.blocks.findIndex((b) => b.exerciseId === id);
  if (id === undefined || first >= i) return null;
  const fitting = fittingExercises(catalog.exercises, t.childCount, app.settings.room).length;
  return fitting < t.blocks.length ? { sameAs: blockKey(first), fitting } : null;
}
