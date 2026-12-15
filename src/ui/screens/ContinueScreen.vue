<script setup lang="ts">
// S12 "Doorgaan waar je was?" (B57, B83). The stand is computed from the clock (B47).
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { continueRunning, run, stopTraining } from '../run';
import { nameOf, timer } from '../runView';
import { SEGMENT_LABEL, timerText, X } from '../texts.nl';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();
onMounted(() => {
  if (!run.active) router.replace('/');
});
const key = computed(() => timer.value?.key ?? null);
const isBlockOrMatch = computed(() => key.value !== null && (key.value.startsWith('block') || key.value === 'match'));
</script>

<template>
  <div v-if="run.active && timer && key" class="ux-screen">
    <main class="continue-body">
      <h1 class="big2 continue-title">{{ X.continueTitle }}</h1>
      <div class="kader">
        <p class="continue-line">
          <b>{{
            X.trainingOf(run.active.snapshot.createdAt, run.active.snapshot.childCount, run.active.countToday)
          }}</b>
        </p>
        <p class="continue-line">
          {{ X.nowPrefix }} <b>{{ X.nowLine(SEGMENT_LABEL[key], isBlockOrMatch ? nameOf(key) : null) }}</b>
        </p>
        <p class="continue-time" data-testid="remaining">{{ timerText(timer.remainingMs) }}</p>
        <p class="sec">{{ timer.paused ? X.isPaused : X.ranOn }}</p>
      </div>
    </main>
    <div class="ux-bottom ux-stack">
      <button type="button" class="ubtn main go" @click="continueRunning">
        <AppIcon name="play" />{{ X.continue }}
      </button>
      <button type="button" class="ubtn" @click="stopTraining">
        <AppIcon name="stop" :size="20" />{{ X.stopToStart }}
      </button>
    </div>
  </div>
</template>
