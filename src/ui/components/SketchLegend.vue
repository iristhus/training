<script setup lang="ts">
// Legend of the symbols that occur in a sketch (S9a, S10; K05: teams differ in shape and letter).
import { computed } from 'vue';
import { X } from '../texts.nl';

const props = defineProps<{ svg: string }>();
const ORDER = ['child', 'team-a', 'team-b', 'tagger', 'ball', 'cone', 'goal', 'trainer', 'dribble', 'run', 'pass'];
const items = computed(() => ORDER.filter((c) => new RegExp(`class="[^"]*\\b${c}\\b`).test(props.svg)));
</script>

<template>
  <div class="legend">
    <span v-for="c in items" :key="c" class="legend-item">
      <!-- B128 point 10: a short line in the real line style of the sketch -->
      <svg
        v-if="['dribble', 'run', 'pass'].includes(c)"
        class="sketch-icon"
        width="24"
        height="14"
        viewBox="0 0 24 14"
        aria-hidden="true"
      >
        <path :class="c" d="M2,7 H22" />
      </svg>
      <svg v-else class="sketch-icon" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <rect v-if="c === 'team-b'" class="team-b" x="1" y="1" width="12" height="12" />
        <path v-else-if="c === 'tagger'" class="tagger" d="M7,1 l6,6 l-6,6 l-6,-6z" />
        <path v-else-if="c === 'cone'" class="cone" d="M7,1 l6,12 h-12z" />
        <rect v-else-if="c === 'goal'" class="goal" x="1" y="3" width="12" height="8" />
        <rect v-else-if="c === 'trainer'" class="trainer" x="1" y="1" width="12" height="12" />
        <circle v-else-if="c === 'ball'" class="ball" cx="7" cy="7" r="5" />
        <circle v-else :class="c" cx="7" cy="7" r="6" />
      </svg>
      {{ X.legend[c] }}
    </span>
  </div>
</template>
