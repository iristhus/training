// Small layer over localStorage (architectuur §2.2, §3.3; bouwplan step 5).
// Every read and write in try/catch; an unreadable or unknown document gives the defaults and is
// thrown away; a failed write keeps the app working in memory and is reported once.
import { STORAGE_PREFIX } from '../config';
import type { ActiveSession, ChildCount, LastTraining, Settings, Training } from '../core/model/types';
import { BLOCK_COUNT_DEFAULT, BLOCK_COUNT_MAX, BLOCK_COUNT_MIN, TRAINING_SCHEMA } from '../core/model/types';
import { activeSessionV2toV3, isActiveSessionV2, isTrainingV2, trainingV2toV3 } from '../core/model/migrate';
import { DEFAULT_ROOM, isChildCount } from '../core/model/rules';

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** In-memory implementation, for unit tests and as fallback when localStorage is not available. */
export class MemoryKeyValue implements KeyValue {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

export const KEYS = {
  settings: `${STORAGE_PREFIX}:settings`,
  lastTraining: `${STORAGE_PREFIX}:lastTraining`,
  active: `${STORAGE_PREFIX}:active`,
  /** B120: number for today chosen before "Start" (S6 via S2b); only valid on the same local date. */
  countToday: `${STORAGE_PREFIX}:countToday`,
  /**
   * B167: the last chosen number of blocks (1–6, incl. the match). A key of its own, like B120: a new
   * required field in the settings would make every stored settings document invalid (§2.2).
   */
  blockCount: `${STORAGE_PREFIX}:blockCount`,
} as const;

export interface BlockCountDoc {
  schemaVersion: 1;
  count: number;
}

export interface CountToday {
  schemaVersion: 1;
  count: ChildCount;
  /** Local date YYYY-MM-DD. */
  date: string;
}

/** Initial settings: room 34 x 25 (FR-16, B21); light theme, sound on, vibration on (B116). */
export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: 1,
  room: { ...DEFAULT_ROOM },
  theme: 'light',
  sound: true,
  vibration: true,
};

export class AppStore {
  /** True once a write failed; the UI shows "niet onthouden" once (architectuur §2.2). */
  writeFailed = false;
  private readonly kv: KeyValue | null;

  constructor(kv: KeyValue | null) {
    this.kv = kv;
  }

  /** The browser's localStorage, or null if even accessing it throws (SecurityError). */
  static browser(): AppStore {
    let kv: KeyValue | null = null;
    try {
      kv = window.localStorage;
    } catch {
      kv = null;
    }
    const store = new AppStore(kv);
    if (kv === null) store.writeFailed = true;
    return store;
  }

  loadSettings(): Settings {
    return this.read(KEYS.settings, isSettings) ?? structuredClone(DEFAULT_SETTINGS);
  }
  saveSettings(s: Settings): void {
    this.write(KEYS.settings, s);
  }
  /** Schema 2 (before W-04) is converted and written back at once (FR-22, B159, AC-58). */
  loadLastTraining(): LastTraining | null {
    return this.readMigrated(KEYS.lastTraining, isTraining, isTrainingV2, trainingV2toV3);
  }
  saveLastTraining(t: LastTraining): void {
    this.write(KEYS.lastTraining, t);
  }
  /** A running training of schema 2 is converted too, so "Doorgaan waar je was?" keeps its stand (B163). */
  loadActive(): ActiveSession | null {
    return this.readMigrated(KEYS.active, isActiveSession, isActiveSessionV2, activeSessionV2toV3);
  }
  saveActive(a: ActiveSession): void {
    this.write(KEYS.active, a);
  }
  clearActive(): void {
    this.remove(KEYS.active);
  }
  /** B120: the number for today, or null; a value from another day is thrown away. */
  loadCountToday(today: string): ChildCount | null {
    const v = this.read(KEYS.countToday, isCountToday);
    if (v === null) return null;
    if (v.date !== today) {
      this.remove(KEYS.countToday);
      return null;
    }
    return v.count;
  }
  saveCountToday(count: ChildCount, today: string): void {
    this.write(KEYS.countToday, { schemaVersion: 1, count, date: today } satisfies CountToday);
  }
  clearCountToday(): void {
    this.remove(KEYS.countToday);
  }
  /** B167: the last chosen number of blocks; the first time 4 (FR-05, AC-54). */
  loadBlockCount(): number {
    return this.read(KEYS.blockCount, isBlockCountDoc)?.count ?? BLOCK_COUNT_DEFAULT;
  }
  saveBlockCount(count: number): void {
    this.write(KEYS.blockCount, { schemaVersion: 1, count } satisfies BlockCountDoc);
  }

  /** read(), but an older document that `old` recognises is converted and stored in the new form. */
  private readMigrated<T, O>(
    key: string,
    valid: (x: unknown) => x is T,
    old: (x: unknown) => x is O,
    convert: (o: O) => T,
  ): T | null {
    const current = this.read(key, (x: unknown): x is T | O => valid(x) || old(x));
    if (current === null || valid(current)) return current as T | null;
    const converted = convert(current as O);
    this.write(key, converted);
    return converted;
  }

  private read<T>(key: string, valid: (x: unknown) => x is T): T | null {
    if (!this.kv) return null;
    let raw: string | null;
    try {
      raw = this.kv.getItem(key);
    } catch {
      return null;
    }
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (valid(parsed)) return parsed;
    } catch {
      // unreadable: fall through
    }
    this.remove(key); // never get stuck on old data (architectuur §2.2)
    return null;
  }

  private write(key: string, value: unknown): void {
    if (!this.kv) {
      this.writeFailed = true;
      return;
    }
    try {
      this.kv.setItem(key, JSON.stringify(value));
    } catch {
      this.writeFailed = true;
    }
  }

  private remove(key: string): void {
    try {
      this.kv?.removeItem(key);
    } catch {
      // ignore
    }
  }
}

// ---------------------------------------------------------------- shape checks (schemaVersion 1)

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isDur = (x: unknown) => isObj(x) && isNum(x.durationSeconds) && x.durationSeconds >= 0;

function isField(x: unknown): boolean {
  return isObj(x) && isNum(x.length) && isNum(x.width) && x.length > 0 && x.width > 0;
}

export function isSettings(x: unknown): x is Settings {
  return (
    isObj(x) &&
    x.schemaVersion === 1 &&
    isField(x.room) &&
    (x.theme === 'light' || x.theme === 'dark') &&
    typeof x.sound === 'boolean' &&
    typeof x.vibration === 'boolean'
  );
}

/**
 * Training of schemaVersion 3 (W-04, A14): 0–5 exercise blocks and the match. Schema 2 is converted
 * (migrate.ts); anything older is "unknown" and is thrown away by read() (architectuur §2.2, AC-53).
 */
export function isTraining(x: unknown): x is Training {
  if (
    !isObj(x) ||
    x.schemaVersion !== TRAINING_SCHEMA ||
    !isChildCount(x.childCount) ||
    typeof x.createdAt !== 'string' ||
    !isDur(x.match) ||
    !Array.isArray(x.blocks) ||
    x.blocks.length > BLOCK_COUNT_MAX - 1
  )
    return false;
  return x.blocks.every((b) => isDur(b) && typeof b.exerciseId === 'string' && b.exerciseId.length > 0);
}

export function isBlockCountDoc(x: unknown): x is BlockCountDoc {
  return (
    isObj(x) &&
    x.schemaVersion === 1 &&
    Number.isInteger(x.count) &&
    (x.count as number) >= BLOCK_COUNT_MIN &&
    (x.count as number) <= BLOCK_COUNT_MAX
  );
}

export function isActiveSession(x: unknown): x is ActiveSession {
  return (
    isObj(x) &&
    x.schemaVersion === TRAINING_SCHEMA &&
    isTraining(x.snapshot) &&
    Array.isArray(x.exercises) &&
    isChildCount(x.countToday) &&
    Number.isInteger(x.currentIndex) &&
    isNum(x.segmentStartedAt) &&
    (x.pausedAt === null || isNum(x.pausedAt)) &&
    Number.isInteger(x.skipped)
  );
}

export function isCountToday(x: unknown): x is CountToday {
  return (
    isObj(x) &&
    x.schemaVersion === 1 &&
    isChildCount(x.count) &&
    typeof x.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(x.date)
  );
}
