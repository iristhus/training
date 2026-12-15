<script setup lang="ts">
// Inline SVG of a catalog sketch (R15): only SVGs that passed check:catalog (architectuur §2.4).
defineProps<{ svg: string }>();
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- validated catalog SVG only (bouwplan §6.2) -->
  <div class="sketch" v-html="svg"></div>
</template>
