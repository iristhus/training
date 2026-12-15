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

// ---------------------------------------------------------------- training (§3.2)

export interface Duration {
  durationSeconds: number; // step 60 s
}
export interface Block {
  durationSeconds: number; // step 60 s
  exerciseId: string;
}
/** One block of exactly 15 minutes, not adjustable, no halves, no swap signal (B73, B75, AC-44). */
export interface Match {
  durationSeconds: 900;
}
export const MATCH_SECONDS = 900;

/**
 * Fixed order of FR-09 as a fixed structure: a wrong order cannot be represented (AC-11, R06).
 * W-02 (B139): 4 practice blocks, the match and the closing; no changeovers and no drink break.
 */
export interface Segments {
  block1: Block;
  block2: Block;
  block3: Block;
  block4: Block;
  match: Match;
  closing: Duration;
}
export type SegmentKey = keyof Segments;
/** The order of FR-09 (B139); the only place it is written down. */
export const SEGMENT_ORDER: readonly SegmentKey[] = ['block1', 'block2', 'block3', 'block4', 'match', 'closing'];
export type BlockKey = 'block1' | 'block2' | 'block3' | 'block4';
export const BLOCK_KEYS: readonly BlockKey[] = ['block1', 'block2', 'block3', 'block4'];

/** Version of the stored training and active session; 2 since W-02 (B139). Older versions are discarded (§2.2). */
export const TRAINING_SCHEMA = 2;

export interface Training {
  schemaVersion: 2; // B139
  childCount: ChildCount; // FR-05
  segments: Segments;
  /** Local date and time, informative only. */
  createdAt: string;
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
  schemaVersion: 2; // B139
  /** Copy at "Start"; never changed. */
  snapshot: Training;
  /** Exercises used, plus the match, with their SVG text (R10). */
  exercises: (BundledExercise | BundledMatch)[];
  /** Leading during execution (S6, R06); only for that day (B83, B93). */
  countToday: ChildCount;
  /** 0..5 in the order of FR-09 (B139); 6 = finished. */
  currentIndex: number;
  /** Epoch ms; moved forward by the pause length on resume. */
  segmentStartedAt: number;
  pausedAt: number | null;
  /** For S11b (K13). */
  skipped: number;
}
