<script setup lang="ts">
// "Er loopt nog een training" (architectuur §5.3 case 1; teksten-bouwfase.md §2, B105).
// Shown at "Start" only, while F4-04 is open; any other trigger only has to set run.confirmRunning.
import { computed } from 'vue';
import { continueRunning, run, stopAndStartAgain } from '../run';
import { nameOf, timer } from '../runView';
import { segmentLabel, T, timerText } from '../texts.nl';
import { useDialogHistory } from '../dialogHistory';

// B176: Android's back button closes the dialog without going to the timer; the start screen stays.
useDialogHistory(
  () => run.confirmRunning,
  () => (run.confirmRunning = false),
);

const lines = computed(() => {
  const a = run.active;
  const t = timer.value;
  if (!a || !t || !t.key) return null;
  const name = t.key.startsWith('block') || t.key === 'match' ? nameOf(t.key) : null;
  return {
    training: T.runningTraining(a.snapshot.createdAt, a.snapshot.childCount, a.countToday),
    now: T.runningNow(segmentLabel(t.key), name, timerText(t.remainingMs)),
  };
});
</script>

<template>
  <div v-if="run.confirmRunning && lines" class="overlay" role="dialog" aria-modal="true" :aria-label="T.runningTitle">
    <div class="dialog">
      <p class="dialog-title">{{ T.runningTitle }}</p>
      <p class="dialog-text">
        <b>{{ lines.training }}</b><br />{{ lines.now }}
      </p>
      <p class="dialog-text">{{ T.runningWarning }}</p>
      <!-- K38: in preparation "Ja" is the green button, as drawn in v5 -->
      <div class="dialog-buttons">
        <button type="button" class="btn prim big" @click="stopAndStartAgain">{{ T.runningYes }}</button>
        <button type="button" class="btn big" @click="continueRunning">{{ T.runningNo }}</button>
      </div>
    </div>
  </div>
</template>
