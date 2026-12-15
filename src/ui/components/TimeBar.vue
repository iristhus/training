<script setup lang="ts">
// Time bar (K01, K41, ontwerp v6): one area per block, width = duration; exercise blocks "B1"…"B5" with
// mow stripes (mirrored one after the other), the match last as "Partij 15" with its duration. Every area
// is at least 24 px wide; the match area shows only "P" when it is narrower than 56 px (container query).
import { computed } from 'vue';
import type { Training } from '../../core/model/types';
import { T } from '../texts.nl';

const props = defineProps<{ training: Training }>();
const minutes = (s: number) => Math.round(s / 60);
const parts = computed(() =>
  [
    ...props.training.blocks.map((b, i) => ({
      key: `block${i + 1}`,
      grow: b.durationSeconds,
      label: `B${i + 1}`,
      short: false,
      cls: `c-blok ${i % 2 === 0 ? 'odd' : 'even'}`,
    })),
    {
      key: 'match',
      grow: props.training.match.durationSeconds,
      label: `Partij ${minutes(props.training.match.durationSeconds)}`,
      short: true,
      cls: 'c-partij',
    },
  ].filter((p) => p.grow > 0),
); // an area of 0 min gets no area (step 5)
const label = computed(() =>
  T.timeBarLabel(
    props.training.blocks.map((b) => minutes(b.durationSeconds)),
    minutes(props.training.match.durationSeconds),
  ),
);
</script>

<template>
  <div class="tlw">
    <div class="tl" role="img" :aria-label="label">
      <div v-for="p in parts" :key="p.key" :class="p.cls" :style="{ flexGrow: p.grow }">
        <span class="tl-full">{{ p.label }}</span><span v-if="p.short" class="tl-short" aria-hidden="true"></span>
      </div>
    </div>
  </div>
</template>
