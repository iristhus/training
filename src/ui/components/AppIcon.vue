<script setup lang="ts">
// One icon from the sprite in index.html (stijl-kalklijn.md §4, K37). Always next to a word or inside a
// control with an aria-label, so it is hidden from assistive technology. Colour follows the text.
export type IconName =
  | 'play'
  | 'pause'
  | 'next'
  | 'gear'
  | 'back'
  | 'close'
  | 'chev'
  | 'bell'
  | 'vib'
  | 'theme'
  | 'check'
  | 'warn'
  | 'ext'
  | 'minus'
  | 'plus'
  | 'down'
  | 'stop'
  | 'here'
  | 'retry'
  | 'help'
  | 'expand';
withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 24 });
</script>

<template>
  <svg class="ic" :width="size" :height="size" aria-hidden="true" focusable="false"><use :href="`#i-${name}`" /></svg>
</template>
