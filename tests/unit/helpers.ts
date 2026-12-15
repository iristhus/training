import { readFileSync } from 'node:fs';
import type { BlockKey, Catalog, ChildCount, Training } from '../../src/core/model/types';
import { STANDARD_DURATIONS } from '../../src/core/model/rules';

export function fixture(name = 'catalog'): Catalog {
  return JSON.parse(readFileSync(`tests/fixtures/${name}.json`, 'utf8')) as Catalog;
}

/** A training with the standard distribution of FR-10 and the given exercises. */
export function training(ids: [string, string, string], childCount: ChildCount = 6): Training {
  const d = STANDARD_DURATIONS;
  return {
    schemaVersion: 1,
    childCount,
    createdAt: '2026-12-15 10:00',
    segments: {
      block1: { durationSeconds: d.block1, exerciseId: ids[0] },
      changeover1: { durationSeconds: d.changeover1 },
      block2: { durationSeconds: d.block2, exerciseId: ids[1] },
      drinkBreak: { durationSeconds: d.drinkBreak },
      changeover2: { durationSeconds: d.changeover2 },
      block3: { durationSeconds: d.block3, exerciseId: ids[2] },
      changeover3: { durationSeconds: d.changeover3 },
      match: { durationSeconds: 900 },
      closing: { durationSeconds: d.closing },
    },
  };
}

export function withDuration(t: Training, key: keyof Training['segments'], seconds: number): Training {
  const c = structuredClone(t);
  (c.segments[key] as { durationSeconds: number }).durationSeconds = seconds;
  return c;
}

export function withExercise(t: Training, key: BlockKey, id: string): Training {
  const c = structuredClone(t);
  c.segments[key].exerciseId = id;
  return c;
}
