<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { app } from './ui/state';
import { applyThemeToDocument, themeFor } from './ui/theme';
import RunningDialog from './ui/components/RunningDialog.vue';

const route = useRoute();
// B144: the chosen theme applies to the whole app (THEME_SCOPE = 'app'); B86 kept as the 'execution' scope.
const theme = computed(() => themeFor(route.meta.execution === true, app.settings.theme));
// A13: the theme class also sits on <html>, so the page background and the shared sketch patterns and
// icons in index.html (outside this element) follow the theme.
watchEffect(() => applyThemeToDocument(theme.value));
</script>

<template>
  <div class="app" :class="`theme-${theme}`" :data-theme="theme">
    <RouterView />
    <RunningDialog />
  </div>
</template>
