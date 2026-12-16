<script setup lang="ts">
// S2a/S2b start screen and S2c confirmation (B71, K09, K27; NFR-09: ≤ 3 taps to a proposal).
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ChildCount } from '../../core/model/types';
import { matchSetup } from '../../core/check/check';
import { totalSeconds } from '../../core/model/rules';
import ChildCountPicker from '../components/ChildCountPicker.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import { useDialogHistory } from '../dialogHistory';
import StorageNotice from '../components/StorageNotice.vue';
import AppIcon from '../components/AppIcon.vue';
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
/** B177: the chosen, not yet used number lives in the app state, so the help (S13) or the gear keeps it. */
const chosen = computed({
  get: () => app.chosenCount,
  set: (n: ChildCount | null) => (app.chosenCount = n),
});
const confirming = ref(false);
// B176: Android's back button closes S2c as "Nee" instead of leaving the start screen or the app.
const dialog = useDialogHistory(
  () => confirming.value,
  () => (confirming.value = false),
);
function keep() {
  confirming.value = false;
  dialog.close();
}

const last = computed(() => app.lastTraining);
/** B83, FR-22: on the day, the check and the match setup follow the number for today. */
const today = computed(() => (last.value ? (app.pendingCount ?? last.value.childCount) : null));
const warningList = computed(() =>
  last.value && today.value ? warnings(check(last.value, app.settings.room, today.value, catalog)) : [],
);
const totalMinutes = computed(() => (last.value ? Math.round(totalSeconds(last.value) / 60) : 0));
/** Ontwerp v6 S2b (K27): the exercises (0–5) and the match last, as a numbered list. */
const summary = computed(() => {
  const t = last.value;
  if (!t) return [];
  const names = t.blocks.map((b, i) => ({
    nr: String(i + 1),
    match: false,
    name: exerciseById(b.exerciseId)?.name ?? T.notInCatalogName,
  }));
  const s = matchSetup(catalog.match, today.value ?? t.childCount);
  return [...names, { nr: 'P', match: true, name: T.matchShort(s.teamA, s.teamB) }];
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
  const n = chosen.value;
  chosen.value = null; // B177: now it has been used
  router.push(propose(n) ? '/training' : '/geen-training');
}
</script>

<template>
  <div class="screen-frame">
    <header class="ph-head">
      <h1>{{ T.appTitle }}</h1>
      <!-- W-06 (K44): the ?-button between the title and the gear; the only way to S13 (B176) -->
      <RouterLink class="ib" to="/uitleg" :aria-label="T.helpButton"><AppIcon name="help" :size="26" /></RouterLink>
      <RouterLink class="ib" to="/instellingen" :aria-label="T.settings"><AppIcon name="gear" :size="26" /></RouterLink>
    </header>
    <main class="ph-body">
      <StorageNotice />
      <!-- B134, B151: a training runs; in the Kalklijn warning style -->
      <div v-if="run.active" class="warn running-line" role="status" data-testid="running-line">
        <p class="warn-title-s"><AppIcon name="warn" :size="18" /> {{ T.runningLine }}</p>
        <button type="button" class="btn prim big" @click="continueRunning">
          <AppIcon name="play" :size="20" />{{ T.toTimer }}
        </button>
      </div>

      <section v-if="last" class="card card-last" aria-labelledby="last-title">
        <p id="last-title" class="eyebrow">{{ T.lastTraining }}</p>
        <p class="ttl last-made">{{ T.madeOn(last.createdAt, last.childCount, app.pendingCount) }}</p>
        <!-- ontwerp v6 S2b (B160): the number of blocks and the total duration -->
        <p class="hint" data-testid="last-blocks">{{ T.blocksLine(last.blocks.length + 1, `${totalMinutes} min`) }}</p>
        <ol class="ex" data-testid="last-list">
          <li v-for="item in summary" :key="item.nr">
            <i class="nr" :class="{ km: item.match }" aria-hidden="true">{{ item.nr }}</i><span>{{ item.name }}</span>
          </li>
        </ol>
        <!-- W-03 (B145, B146): no "voldoet" line; only deviations are shown, in the S4 style. -->
        <div v-if="warningList.length > 0" class="warn warn-m">
          <AppIcon name="warn" :size="18" /><span>{{ T.deviations(warningList.length) }}</span>
        </div>
        <button type="button" class="btn prim big" data-testid="start" @click="startTraining">
          <AppIcon name="play" :size="22" />{{ T.start }}
        </button>
        <div class="row-2">
          <RouterLink class="btn" to="/training">{{ T.adjust }}</RouterLink>
          <RouterLink class="btn" to="/uitvoeren/aantal">{{ T.count }}</RouterLink>
        </div>
      </section>

      <h2 class="h2">{{ last ? T.orMakeNew : T.howMany }}</h2>
      <ChildCountPicker :model-value="chosen" @update:model-value="pick" />
      <p v-if="!last" class="hint">{{ T.onlyFourToEight }}</p>
      <button type="button" class="btn prim big" :disabled="chosen === null" @click="onMake">
        {{ T.makeProposal }}
      </button>
      <p v-if="last" class="hint">{{ T.chooseCountFirst }}</p>
      <template v-else>
        <p class="hint room-line">
          {{ T.roomLine(app.settings.room) }} ·
          <RouterLink class="inline-target" to="/instellingen">{{ T.change }}</RouterLink>
        </p>
        <p class="hint">{{ T.lastWillAppear }}</p>
      </template>
    </main>

    <ConfirmDialog
      v-if="confirming && last && chosen !== null"
      :title="T.confirmTitle"
      :text="T.confirmText(last.createdAt, last.childCount, chosen)"
      :yes="T.confirmYes"
      :no="T.confirmNo"
      @yes="make"
      @no="keep"
    />
  </div>
</template>
