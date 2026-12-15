<script setup lang="ts">
// −/+ per minute instead of a text field (K02, B54). Minimum 0 (architectuur §5.3 case 6).
import { mmss, T } from '../texts.nl';
import AppIcon from './AppIcon.vue';

const props = defineProps<{ seconds: number; warn?: boolean; label: string }>();
const emit = defineEmits<{ change: [number] }>();
const STEP = 60;
/** Upper bound of one segment: the whole training (60 min); approved with B126. */
const MAX = 3600;
</script>

<template>
  <span class="stepper" role="group" :aria-label="label">
    <button
      type="button"
      :aria-label="T.shorter"
      :disabled="props.seconds <= 0"
      @click="emit('change', Math.max(0, props.seconds - STEP))"
    >
      <AppIcon name="minus" />
    </button>
    <span class="stepper-value" :class="{ 'warn-text': warn }" aria-live="polite">{{ mmss(props.seconds) }}</span>
    <button
      type="button"
      :aria-label="T.longer"
      :disabled="props.seconds >= MAX"
      @click="emit('change', Math.min(MAX, props.seconds + STEP))"
    >
      <AppIcon name="plus" />
    </button>
  </span>
</template>
