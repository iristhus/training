// Small layer over localStorage (architectuur §2.2, §3.3; bouwplan step 5).
// Every read and write in try/catch; an unreadable or unknown document gives the defaults and is
// thrown away; a failed write keeps the app working in memory and is reported once.
import { STORAGE_PREFIX } from '../config';
import type { ActiveSession, ChildCount, LastTraining, Settings, Training } from '../core/model/types';
import { BLOCK_KEYS, SEGMENT_ORDER, TRAINING_SCHEMA } from '../core/model/types';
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
} as const;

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
  loadLastTraining(): LastTraining | null {
    return this.read(KEYS.lastTraining, isTraining);
  }
  saveLastTraining(t: LastTraining): void {
    this.write(KEYS.lastTraining, t);
  }
  loadActive(): ActiveSession | null {
    return this.read(KEYS.active, isActiveSession);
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
 * Training of schemaVersion 2 (W-02, B139: blocks 1–4, match, closing). An older version is
 * "unknown" and is thrown away by read() (architectuur §2.2).
 */
export function isTraining(x: unknown): x is Training {
  if (
    !isObj(x) ||
    x.schemaVersion !== TRAINING_SCHEMA ||
    !isChildCount(x.childCount) ||
    typeof x.createdAt !== 'string'
  )
    return false;
  const s = x.segments;
  if (!isObj(s)) return false;
  if (!SEGMENT_ORDER.every((k) => isDur(s[k]))) return false;
  if (!BLOCK_KEYS.every((k) => typeof (s[k] as Record<string, unknown>).exerciseId === 'string')) return false;
  return (s.match as Record<string, unknown>).durationSeconds === 900;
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
