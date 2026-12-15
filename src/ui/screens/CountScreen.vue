<script setup lang="ts">
// S6 number of children today (B50, B83, B93). Applies only today; the training keeps its number.
// Opened via "Aantal" in S2b (before the start) or via ⚙ in the timer (during the run).
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { CHILD_COUNTS, type BundledExercise, type ChildCount } from '../../core/model/types';
import { check, matchSetup, warnings } from '../../core/check/check';
import { app, catalog } from '../state';
import { countToday, run, setCountToday } from '../run';
import { field, findingSummary, X } from '../texts.nl';

const router = useRouter();
const t = computed(() => run.active?.snapshot ?? app.lastTraining);
const n = computed(() => countToday());
const back = computed(() => (run.active ? '/uitvoeren' : '/'));
const exercises = computed(() =>
  run.active ? (run.active.exercises.filter((e) => e.kind === 'exercise') as BundledExercise[]) : catalog.exercises,
);
const match = computed(
  () => (run.active ? run.active.exercises.find((e) => e.kind === 'match') : catalog.match) ?? catalog.match,
);
const found = computed(() =>
  t.value && n.value
    ? warnings(
        check(t.value, app.settings.room, n.value, {
          exercises: exercises.value,
          match: match.value as typeof catalog.match,
        }),
      )
    : [],
);
const setup = computed(() => (n.value ? matchSetup(match.value as typeof catalog.match, n.value) : null));
function pick(c: ChildCount) {
  setCountToday(c);
}
function close() {
  router.push(back.value);
}
</script>

<template>
  <div v-if="t && n" class="ux-screen">
    <header class="uhead">
      <button type="button" class="ubtn" :aria-label="X.close" @click="close">✕</button>
      <h1>{{ X.countTitle }}</h1>
    </header>
    <main class="ux-body">
      <div class="ux-chips" role="group" :aria-label="X.countTitle">
        <button
          v-for="c in CHILD_COUNTS"
          :key="c"
          type="button"
          class="ubtn"
          :class="{ go: c === n }"
          :aria-pressed="c === n"
          @click="pick(c)"
        >
          {{ c }}
        </button>
      </div>
      <p class="sec small">{{ X.madeFor(t.childCount, n) }}</p>
      <div v-if="found.length === 0" class="uok">{{ X.allFit(n) }}</div>
      <p v-for="(f, i) in found" :key="i" class="uwarn">{{ findingSummary(f) }}</p>
      <div v-if="setup" class="kader">
        <b>{{ X.matchBecomes(setup.teamA, setup.teamB, field(setup.field)) }}</b>
        <template v-if="setup.swapTip"><br />{{ X.tip }} {{ X.tipText }}</template>
      </div>
    </main>
    <div class="ux-bottom">
      <button type="button" class="ubtn main go ux-full" @click="close">{{ X.done }}</button>
    </div>
  </div>
</template>
