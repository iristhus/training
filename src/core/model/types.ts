// Data model, architectuur §3 (version 3.2), with English names from the glossary in §3.6.
// Durations are always in seconds; lengths and widths in metres.

/** Number of children: only 4–8 (FR-05, B36). */
export type ChildCount = 4 | 5 | 6 | 7 | 8;
export const CHILD_COUNTS: readonly ChildCount[] = [4, 5, 6, 7, 8];

// ---------------------------------------------------------------- catalog (C5, §3.1)

/** Equipment kinds, for display on the cheat sheet only (FR-20, B77). */
export type EquipmentKind = 'ball' | 'cone' | 'bib' | 'miniGoal' | 'pole';
export const EQUIPMENT_KINDS: readonly EquipmentKind[] = ['ball', 'cone', 'bib', 'miniGoal', 'pole'];

export interface EquipmentLine {
  kind: EquipmentKind;
  /** As stated by the source (FR-03). */
  count: number;
  /** Only for 'pole': must be true to be in the catalog (B81); shown as "hoedje" (B93). */
  markerOnly?: boolean;
}

export interface FieldSize {
  length: number;
  width: number;
}

export interface RoleCheck {
  by: string;
  /** Local date, YYYY-MM-DD. */
  on: string;
}

export interface Exercise {
  /** Stable, never reused. */
  id: string;
  name: string;
  kind: 'exercise' | 'match'; // FR-03
  sourceUrl: string; // FR-01, NFR-04
  ageCategory: string; // literally from the source (AC-06)
  playersMin: number; // FR-07a, W5; catalog rule §3.1.1 (B90)
  playersMax: number;
  equipment: EquipmentLine[]; // display only (B77)
  /** null = "bron noemt geen veldmaat" (B52, B59). Several variants allowed (§3.1.1). */
  fieldSizes: FieldSize[] | null;
  sourceDurationSeconds: number | null; // FR-11
  explanation: string[]; // 1–3 sentences, own words (B31)
  /** Path of the SVG, relative to the catalog file; rendered inline (§2.4). */
  sketch: string;
  sourceOpenedOn: string;
  checked: RoleCheck & { b15_2: boolean; b15_4: boolean }; // analyst (B27)
  reviewed?: RoleCheck; // tester (B27)
  approved?: RoleCheck; // client (B27)
  /** Never delete; false = no longer proposed. */
  active: boolean;
}

/** Match setup per number of children (FR-08). The only place of the match field (R06). */
export interface MatchSetup {
  childCount: ChildCount;
  teamA: number;
  teamB: number;
  field: FieldSize; // at 7 children 30 x 15 (B39)
  /** true at 5 and 7: a tip on the cheat sheet, no timer event (B75). */
  swapTip: boolean;
}

export type MatchExercise = Omit<Exercise, 'fieldSizes'> & { setups: MatchSetup[] };

export interface Catalog {
  /** Shown in the settings screen. */
  version: string;
  exercises: Exercise[];
  match: MatchExercise; // "Voetbal partijspel" (B28)
}

/** Catalog as bundled in the app: each sketch replaced by its validated SVG text. */
export interface BundledExercise extends Exercise {
  sketchSvg: string;
}
export interface BundledMatch extends MatchExercise {
  sketchSvg: string;
}
export interface BundledCatalog {
  version: string;
  exercises: BundledExercise[];
  match: BundledMatch;
}

// ---------------------------------------------------------------- training (§3.2, A14)

/** An exercise block (FR-09): one exercise and its planned duration (step 60 s). */
export interface Block {
  durationSeconds: number;
  exerciseId: string;
}
/** The match (FR-08): always the last block (B161); 15 min by default, adjustable per minute (B161, B162). */
export interface Match {
  durationSeconds: number;
}

/**
 * W-04 (B159–B162, A14): 0–5 exercise blocks and the match. The match is a separate field, so a training
 * without a match, or with the match anywhere but last, cannot be represented (AC-11, AC-55, R06).
 * The closing fell away (B160). n = blocks.length + 1 = the number of blocks the trainer chooses (1–6).
 */
export interface Training {
  schemaVersion: 3;
  childCount: ChildCount; // FR-05
  blocks: Block[];
  match: Match;
  /** Local date and time, informative only. */
  createdAt: string;
}

/** Version of the stored training and active session; 3 since W-04 (B159). Schema 2 is converted (FR-22). */
export const TRAINING_SCHEMA = 3;

/** FR-05 (B160, B161): 1–6 blocks including the match; by default 4 = 3 exercise blocks + the match. */
export const BLOCK_COUNT_MIN = 1;
export const BLOCK_COUNT_MAX = 6;
export const BLOCK_COUNT_DEFAULT = 4;

/** Names of the parts of one training, in the order of FR-09: block1 … blockK, then the match. */
export type BlockKey = `block${number}`;
export type SegmentKey = BlockKey | 'match';
export const blockKey = (index: number): BlockKey => `block${index + 1}`;
export const blockIndex = (key: BlockKey): number => Number(key.slice(5)) - 1;
export const isBlockKey = (key: string): key is BlockKey => /^block[1-9]$/.test(key);

/** The order of FR-09 for this training: the exercise blocks, then the match (the only place it is derived). */
export function segmentOrder(t: Pick<Training, 'blocks'>): SegmentKey[] {
  return [...t.blocks.map((_, i) => blockKey(i)), 'match'];
}
/** The exercise block of a key, or null when the training has no such block. */
export function blockOf(t: Pick<Training, 'blocks'>, key: BlockKey): Block | null {
  return t.blocks[blockIndex(key)] ?? null;
}
/** Planned duration of a part (0 for a key the training does not have). */
export function durationOfSegment(t: Pick<Training, 'blocks' | 'match'>, key: SegmentKey): number {
  return key === 'match' ? t.match.durationSeconds : (blockOf(t, key)?.durationSeconds ?? 0);
}

// ---------------------------------------------------------------- device only (C6, §3.3)

export interface Settings {
  schemaVersion: 1;
  room: FieldSize; // first time 34 x 25 (FR-16, B21)
  theme: 'light' | 'dark'; // applies only within THEME_SCOPE (B86)
  sound: boolean;
  vibration: boolean;
}

/** B71: the last created training, until a new one is made. */
export type LastTraining = Training;

export interface ActiveSession {
  schemaVersion: 3; // B159
  /** Copy at "Start"; never changed. */
  snapshot: Training;
  /** Exercises used, plus the match, with their SVG text (R10). */
  exercises: (BundledExercise | BundledMatch)[];
  /** Leading during execution (S6, R06); only for that day (B83, B93). */
  countToday: ChildCount;
  /** 0..n − 1 in the order of FR-09 (segmentOrder); n = finished. */
  currentIndex: number;
  /** Epoch ms; moved forward by the pause length on resume. */
  segmentStartedAt: number;
  pausedAt: number | null;
  /** For S11b (K13). */
  skipped: number;
}
