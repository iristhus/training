<script setup lang="ts">
// In-page confirmation with two equally large buttons (K09); never window.confirm (AC-40).
defineProps<{ title: string; text: string; yes: string; no: string }>();
const emit = defineEmits<{ yes: []; no: [] }>();
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" :aria-label="title">
    <div class="card dialog">
      <p class="dialog-title">{{ title }}</p>
      <p class="dialog-text">{{ text }}</p>
      <div class="dialog-buttons">
        <button type="button" class="btn prim big" @click="emit('yes')">{{ yes }}</button>
        <button type="button" class="btn big" @click="emit('no')">{{ no }}</button>
      </div>
    </div>
  </div>
</template>
