<script setup lang="ts">
// Time bar: the width is the duration (K01); the match is one fixed area "Partij 15" (B75).
import { computed } from 'vue';
import type { Training } from '../../core/model/types';
import { SEGMENT_ORDER } from '../../core/model/types';
import { T } from '../texts.nl';

const props = defineProps<{ training: Training }>();
// Ontwerp v4 S3 (B139): B1–B4, "Partij 15" and "A" for the closing.
const LABEL: Record<string, string> = {
  block1: 'B1',
  block2: 'B2',
  block3: 'B3',
  block4: 'B4',
  match: 'Partij 15',
  closing: 'A',
};
const KIND: Record<string, string> = {
  block1: 'c-blok',
  block2: 'c-blok',
  block3: 'c-blok',
  block4: 'c-blok',
  match: 'c-partij',
};
const parts = computed(() =>
  SEGMENT_ORDER.map((k) => ({
    key: k,
    grow: props.training.segments[k].durationSeconds,
    label: LABEL[k] ?? '',
    // Kalklijn: blocks in two tints of mow stripes, mirrored one after the other (stijl-kalklijn.md §1).
    cls: KIND[k]
      ? `${KIND[k]}${KIND[k] === 'c-blok' ? (Number(k.slice(-1)) % 2 === 1 ? ' odd' : ' even') : ''}`
      : 'c-closing',
  })).filter((p) => p.grow > 0),
);
</script>

<template>
  <div class="tlw">
    <div class="tl" role="img" :aria-label="T.timeBarLabel">
      <div v-for="p in parts" :key="p.key" :class="p.cls" :style="{ flexGrow: p.grow }">{{ p.label }}</div>
    </div>
  </div>
</template>
