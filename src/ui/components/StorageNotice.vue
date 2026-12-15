<script setup lang="ts">
// "Instellingen worden op deze telefoon niet onthouden", once (architectuur §2.2, §10-12).
// It appears on the screen the trainer sees right after saving failed (or at start, if storage is
// blocked). The claim waits one macrotask, so a screen that is navigated away from does not take it.
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { app } from '../state';
import { T } from '../texts.nl';
import AppIcon from './AppIcon.vue';

const show = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
function claimLater() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (app.storageFailed && !app.storageWarningShown) {
      app.storageWarningShown = true;
      show.value = true;
    }
  }, 0);
}
onMounted(claimLater);
watch(() => app.storageFailed, claimLater);
onUnmounted(() => clearTimeout(timer));
</script>

<template>
  <p v-if="show" class="warn warn-m" role="status"><AppIcon name="warn" :size="18" />{{ T.storageFailed }}</p>
</template>
