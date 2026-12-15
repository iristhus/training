import { readFileSync } from 'node:fs';
import type { BlockKey, Catalog, ChildCount, SegmentKey, Training } from '../../src/core/model/types';
import { blockIndex } from '../../src/core/model/types';
import type { TrainingV2 } from '../../src/core/model/migrate';
import { BLOCK_SECONDS, MATCH_SECONDS } from '../../src/core/model/rules';

export function fixture(name = 'catalog'): Catalog {
  return JSON.parse(readFileSync(`tests/fixtures/${name}.json`, 'utf8')) as Catalog;
}

/**
 * A schema 3 training with the standard distribution of FR-10 (B160, B161): one exercise block of 10 min
 * per id, then the match of 15 min. Three ids = the default of 4 blocks.
 */
export function training(ids: string[], childCount: ChildCount = 6): Training {
  return {
    schemaVersion: 3,
    childCount,
    createdAt: '2026-12-15 10:00',
    blocks: ids.map((exerciseId) => ({ exerciseId, durationSeconds: BLOCK_SECONDS })),
    match: { durationSeconds: MATCH_SECONDS },
  };
}

/** A schema 2 training (before W-04), for the conversion tests only (B159, AC-58). */
export function trainingV2(ids: [string, string, string, string], childCount: ChildCount = 6): TrainingV2 {
  return {
    schemaVersion: 2,
    childCount,
    createdAt: '2026-12-15 10:00',
    segments: {
      block1: { durationSeconds: 600, exerciseId: ids[0] },
      block2: { durationSeconds: 600, exerciseId: ids[1] },
      block3: { durationSeconds: 600, exerciseId: ids[2] },
      block4: { durationSeconds: 600, exerciseId: ids[3] },
      match: { durationSeconds: 900 },
      closing: { durationSeconds: 300 },
    },
  };
}

export function withDuration(t: Training, key: SegmentKey, seconds: number): Training {
  const c = structuredClone(t);
  if (key === 'match') c.match.durationSeconds = seconds;
  else c.blocks[blockIndex(key)].durationSeconds = seconds;
  return c;
}

export function withExercise(t: Training, key: BlockKey, id: string): Training {
  const c = structuredClone(t);
  c.blocks[blockIndex(key)].exerciseId = id;
  return c;
}
