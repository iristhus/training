<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { app } from './ui/state';
import { themeFor } from './ui/theme';
import RunningDialog from './ui/components/RunningDialog.vue';

const route = useRoute();
// B86: dark only in execution mode (S6–S12); preparation (S1–S4) is always light.
const theme = computed(() => themeFor(route.meta.execution === true, app.settings.theme));
</script>

<template>
  <div class="app" :class="`theme-${theme}`" :data-theme="theme">
    <RouterView />
    <RunningDialog />
  </div>
</template>
