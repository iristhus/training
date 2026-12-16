<script setup lang="ts">
// S13 "Zo werkt de app" (W-06, FR-24, K44, A15; B176, B177). The help about using the app, for the client.
// Seven topics as native <details>/<summary>: closed at every opening (a new component each time), more may be
// open at once, nothing stored (FR-22). The text is in texts.nl.ts (teksten-bouwfase.md §4, AC-62).
// Its own route: the back button in the header and Android's back button both go to the start screen.
import { onMounted, onUnmounted, ref } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import { T } from '../texts.nl';

/** The scroll hint shows only while something is below the visible part (pattern of S3). */
const endEl = ref<HTMLElement | null>(null);
const atEnd = ref(true);
let observer: IntersectionObserver | null = null;
onMounted(() => {
  if (endEl.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([e]) => (atEnd.value = e.isIntersecting));
    observer.observe(endEl.value);
  }
});
onUnmounted(() => observer?.disconnect());
</script>

<template>
  <div class="screen-frame">
    <header class="ph-head">
      <RouterLink class="ib" to="/" :aria-label="T.backHome"><AppIcon name="back" :size="26" /></RouterLink>
      <h1>{{ T.helpTitle }}</h1>
    </header>
    <main class="ph-body">
      <div class="acc" data-testid="help-topics">
        <details v-for="topic in T.helpTopics" :key="topic.title">
          <summary>
            <span>{{ topic.title }}</span><AppIcon name="down" :size="22" />
          </summary>
          <p>{{ topic.text }}</p>
        </details>
      </div>
      <div ref="endEl" class="scroll-end" aria-hidden="true"></div>
      <div v-if="!atEnd" class="scroll-hint" aria-hidden="true" data-testid="scroll-hint">
        <AppIcon name="down" :size="14" />{{ T.helpScrollHint }}
      </div>
    </main>
  </div>
</template>
