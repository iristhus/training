<script setup lang="ts">
// S2a/S2b start screen and S2c confirmation (B71, K09, K27; NFR-09: ≤ 3 taps to a proposal).
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ChildCount } from '../../core/model/types';
import { BLOCK_KEYS } from '../../core/model/types';
import { matchSetup } from '../../core/check/check';
import ChildCountPicker from '../components/ChildCountPicker.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import StorageNotice from '../components/StorageNotice.vue';
import { app, catalog, exerciseById, firstTap, propose } from '../state';
import { check, warnings } from '../../core/check/check';
import { T } from '../texts.nl';
import { continueRunning, run, startTraining } from '../run';
import { markStartVisible } from '../debug';
import { onMounted } from 'vue';

const router = useRouter();
onMounted(() => {
  if (app.lastTraining) markStartVisible(); // B87 part 1
});
const chosen = ref<ChildCount | null>(null);
const confirming = ref(false);

const last = computed(() => app.lastTraining);
/** B83, FR-22: on the day, the check and the match setup follow the number for today. */
const today = computed(() => (last.value ? (app.pendingCount ?? last.value.childCount) : null));
const warningList = computed(() =>
  last.value && today.value ? warnings(check(last.value, app.settings.room, today.value, catalog)) : [],
);
const summary = computed(() => {
  const t = last.value;
  if (!t) return '';
  const names = BLOCK_KEYS.map((k) => exerciseById(t.segments[k].exerciseId)?.name ?? T.notInCatalogName);
  const s = matchSetup(catalog.match, today.value ?? t.childCount);
  return [...names, T.matchShort(s.teamA, s.teamB)].join(' · ');
});

function pick(n: ChildCount) {
  firstTap();
  chosen.value = n;
}

function onMake() {
  if (chosen.value === null) return;
  if (last.value)
    confirming.value = true; // K09: a new proposal replaces the only remembered training
  else make();
}

function make() {
  confirming.value = false;
  if (chosen.value === null) return;
  router.push(propose(chosen.value) ? '/voorstel' : '/geen-voorstel');
}
</script>

<template>
  <div class="screen-frame">
    <header class="ph-head">
      <h1>{{ T.appTitle }}</h1>
      <RouterLink class="btn icon-btn" to="/instellingen" :aria-label="T.settings">⚙</RouterLink>
    </header>
    <main class="ph-body">
      <StorageNotice />
      <div v-if="run.active" class="warn running-line" role="status" data-testid="running-line">
        <p class="warn-title-s">{{ T.runningLine }}</p>
        <button type="button" class="btn prim full" @click="continueRunning">{{ T.toTimer }}</button>
      </div>

      <section v-if="last" class="card card-last" aria-labelledby="last-title">
        <p id="last-title" class="muted small">{{ T.lastTraining }}</p>
        <p class="last-made">{{ T.madeOn(last.createdAt, last.childCount, app.pendingCount) }}</p>
        <p class="small">{{ summary }}</p>
        <div v-if="warningList.length === 0" class="ok">{{ T.okAll }}</div>
        <div v-else class="warn">{{ T.deviations(warningList.length) }}</div>
        <button type="button" class="btn prim big full" data-testid="start" @click="startTraining">
          {{ T.start }}
        </button>
        <div class="row-2">
          <RouterLink class="btn" to="/voorstel">{{ T.adjust }}</RouterLink>
          <RouterLink class="btn" to="/uitvoeren/aantal">{{ T.count }}</RouterLink>
        </div>
      </section>

      <p class="h-question" :class="{ 'h-new': last }">{{ last ? T.orMakeNew : T.howMany }}</p>
      <ChildCountPicker :model-value="chosen" @update:model-value="pick" />
      <p v-if="!last" class="muted small">{{ T.onlyFourToEight }}</p>
      <button type="button" class="btn prim big full make" :disabled="chosen === null" @click="onMake">
        {{ T.makeProposal }}
      </button>
      <p v-if="last" class="muted small">{{ T.chooseCountFirst }}</p>
      <template v-else>
        <p class="muted room-line">
          {{ T.roomLine(app.settings.room) }} ·
          <RouterLink class="src inline-target" to="/instellingen">{{ T.change }}</RouterLink>
        </p>
        <p class="muted">{{ T.lastWillAppear }}</p>
      </template>
    </main>

    <ConfirmDialog
      v-if="confirming && last && chosen !== null"
      :title="T.confirmTitle"
      :text="T.confirmText(last.createdAt, last.childCount, chosen)"
      :yes="T.confirmYes"
      :no="T.confirmNo"
      @yes="make"
      @no="confirming = false"
    />
  </div>
</template>
