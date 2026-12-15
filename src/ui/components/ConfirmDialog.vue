<script setup lang="ts">
// In-page confirmation with two equally large buttons under each other (K09, K38); never window.confirm
// (AC-40). One pattern for all dialogs; it follows the theme. `green` is the button in the primary colour:
// "Ja" in preparation (S2c), "Nee, ga door" at "Training stoppen?" (K38: going on is the safe choice).
// `execution`: the 72 px buttons of the execution mode (B45).
import AppIcon from './AppIcon.vue';

withDefaults(
  defineProps<{
    title: string;
    text: string;
    yes: string;
    no: string;
    green?: 'yes' | 'no';
    execution?: boolean;
    yesIcon?: 'stop';
  }>(),
  { green: 'yes', execution: false, yesIcon: undefined },
);
const emit = defineEmits<{ yes: []; no: [] }>();
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" :aria-label="title">
    <div class="dialog">
      <p class="dialog-title">{{ title }}</p>
      <p class="dialog-text">{{ text }}</p>
      <div class="dialog-buttons">
        <button
          type="button"
          :class="execution ? ['ubtn', 'main', { go: green === 'yes' }] : ['btn', 'big', { prim: green === 'yes' }]"
          @click="emit('yes')"
        >
          <AppIcon v-if="yesIcon" :name="yesIcon" :size="22" />{{ yes }}
        </button>
        <button
          type="button"
          :class="execution ? ['ubtn', 'main', { go: green === 'no' }] : ['btn', 'big', { prim: green === 'no' }]"
          @click="emit('no')"
        >
          {{ no }}
        </button>
      </div>
    </div>
  </div>
</template>
