<script setup lang="ts">
// Choice buttons 4–8 (FR-05, AC-20). No number preselected on the start screen (K03).
import { CHILD_COUNTS, type ChildCount } from '../../core/model/types';
import { T } from '../texts.nl';

defineProps<{ modelValue: ChildCount | null; small?: boolean; label?: string }>();
const emit = defineEmits<{ 'update:modelValue': [ChildCount] }>();
</script>

<template>
  <div class="chips" :class="{ sm: small }" role="group" :aria-label="label ?? T.howMany">
    <button
      v-for="n in CHILD_COUNTS"
      :key="n"
      type="button"
      class="chip"
      :class="{ sel: modelValue === n }"
      :aria-pressed="modelValue === n"
      @click="emit('update:modelValue', n)"
    >
      {{ n }}
    </button>
    <span v-if="small" class="chips-unit">{{ T.children }}</span>
  </div>
</template>
