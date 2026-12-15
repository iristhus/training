<script setup lang="ts">
// S11b "Training klaar" (B71, B83, K13; teksten-bouwfase.md §3). Nothing is asked; the run is cleared.
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { totalSeconds } from '../../core/model/rules';
import { run, undoLast } from '../run';
import { mmss, T, X } from '../texts.nl';
import AppIcon from '../components/AppIcon.vue';

const router = useRouter();
onMounted(() => {
  if (!run.done) router.replace('/');
});
function toStart() {
  run.done = null;
  run.undo = null;
  router.push('/');
}
</script>

<template>
  <div v-if="run.done" class="ux-screen done">
    <main class="done-body">
      <span class="done-check"><AppIcon name="check" :size="56" /></span>
      <h1 class="big2 done-title">{{ T.doneTitle }}</h1>
      <p class="done-line">
        {{ X.doneOf(run.done.snapshot.createdAt, run.done.snapshot.childCount, run.done.countToday) }}
      </p>
      <p class="sec">{{ T.donePlanned(mmss(totalSeconds(run.done.snapshot.segments)), run.done.skipped) }}</p>
      <p class="sec done-kept">{{ T.doneKept(run.done.snapshot.childCount) }}</p>
    </main>
    <div class="ux-bottom">
      <button v-if="run.undo" type="button" class="ubtn ux-full" @click="undoLast">{{ X.undo }}</button>
      <button type="button" class="ubtn main go ux-full" @click="toStart">{{ T.toStart }}</button>
    </div>
  </div>
</template>
