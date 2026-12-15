<script setup lang="ts">
// Time bar: the width is the duration (K01); the match is one fixed area "Partij 15" (B75).
import { computed } from 'vue';
import type { Training } from '../../core/model/types';
import { SEGMENT_ORDER } from '../../core/model/types';
import { T } from '../texts.nl';

const props = defineProps<{ training: Training }>();
const LABEL: Record<string, string> = { block1: 'B1', block2: 'B2', block3: 'B3', drinkBreak: 'D', match: 'Partij 15' };
const KIND: Record<string, string> = {
  block1: 'c-blok',
  block2: 'c-blok',
  block3: 'c-blok',
  drinkBreak: 'c-pauze',
  match: 'c-partij',
};
const parts = computed(() =>
  SEGMENT_ORDER.map((k) => ({
    key: k,
    grow: props.training.segments[k].durationSeconds,
    label: LABEL[k] ?? '',
    cls: KIND[k] ?? 'c-ombouw',
  })).filter((p) => p.grow > 0),
);
</script>

<template>
  <div class="tl" role="img" :aria-label="T.timeBarLabel">
    <div v-for="p in parts" :key="p.key" :class="p.cls" :style="{ flexGrow: p.grow }">{{ p.label }}</div>
  </div>
</template>
