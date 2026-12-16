<script setup lang="ts">
// S3 training and adjusting, with S4 warnings (FR-06–FR-14, FR-21–FR-23; K01, K02, K07, K08, K29, K31).
// W-04 (ontwerp v6): the block stepper (K41, B167), the match last with a duration stepper (B161), no closing.
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ChildCount, SegmentKey } from '../../core/model/types';
import { BLOCK_COUNT_MIN, blockIndex, isBlockKey, segmentOrder } from '../../core/model/types';
import { totalSeconds } from '../../core/model/rules';
import { findingsFor, matchSetup } from '../../core/check/check';
import ChildCountPicker from '../components/ChildCountPicker.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import { useDialogHistory } from '../dialogHistory';
import DurationStepper from '../components/DurationStepper.vue';
import ExerciseDetails from '../components/ExerciseDetails.vue';
import ExpandButton from '../components/ExpandButton.vue';
import StorageNotice from '../components/StorageNotice.vue';
import TimeBar from '../components/TimeBar.vue';
import AppIcon from '../components/AppIcon.vue';
import { startTraining } from '../run';
import {
  app,
  canAddBlock,
  catalog,
  changeBlockCount,
  exerciseById,
  findings,
  firstTap,
  isStandard,
  propose,
  repeatOf,
  restoreStandard,
  updateTraining,
  warningList,
} from '../state';
import {
  field,
  findingAtSegment,
  mmss,
  findingsCanStart,
  findingsHeader,
  findingSummary,
  segmentLabel,
  T,
} from '../texts.nl';

const router = useRouter();
const confirming = ref(false);
/** W-07 (FR-25): at most one card open; screen state only, never stored, closed on every change below. */
const open = ref<SegmentKey | null>(null);
const toggle = (k: SegmentKey) => (open.value = open.value === k ? null : k);
const detailsId = (k: SegmentKey) => `details-${k}`;
/** B153 point 1: the scroll hint shows while the end of the proposal is not in view. */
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
onMounted(() => {
  if (!app.lastTraining) router.replace('/');
});

const t = computed(() => app.lastTraining);
const total = computed(() => (t.value ? totalSeconds(t.value) : 0));
const setup = computed(() => (t.value ? matchSetup(catalog.match, t.value.childCount) : null));
const order = computed(() => (t.value ? segmentOrder(t.value) : []));
/** n: the number of blocks including the match (K41). */
const blockCount = computed(() => (t.value ? t.value.blocks.length + 1 : 0));
const block = (k: SegmentKey) => (t.value && isBlockKey(k) ? t.value.blocks[blockIndex(k)] : null);
const segWarnings = (k: SegmentKey) => findingsFor(findings.value, k).filter((f) => f.level === 'warning');
/** In S3 the block shows B52 and "niet meer in de catalogus"; match info belongs on the cheat sheet (S10). */
const segInfo = (k: SegmentKey) =>
  findingsFor(findings.value, k).filter((f) => f.level === 'info' && f.segment !== 'match');
const fieldText = (id: string) => {
  const e = exerciseById(id);
  return e?.fieldSizes?.length ? ` · ${e.fieldSizes.map(field).join(' of ')}` : '';
};

function setCount(n: ChildCount) {
  firstTap();
  updateTraining((x) => (x.childCount = n)); // FR-05, FR-12: a lasting change of the training
}
/** Every block, the match too (B161), per minute (K02). */
function setDuration(k: SegmentKey, seconds: number) {
  firstTap();
  updateTraining((x) => {
    if (k === 'match') x.match.durationSeconds = seconds;
    else if (isBlockKey(k) && x.blocks[blockIndex(k)]) x.blocks[blockIndex(k)].durationSeconds = seconds;
  });
}
function changeBlocks(delta: 1 | -1) {
  firstTap();
  open.value = null;
  changeBlockCount(delta);
}
// B176: Android's back button closes "Nieuwe training maken?" as "Nee".
const dialog = useDialogHistory(
  () => confirming.value,
  () => (confirming.value = false),
);
function keep() {
  confirming.value = false;
  dialog.close();
}
function renew() {
  confirming.value = false;
  if (!t.value) return;
  open.value = null;
  if (propose(t.value.childCount, t.value))
    dialog.close(); // stays on this screen
  else router.push('/geen-training');
}
</script>

<template>
  <div v-if="t && setup" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="ib" to="/" :aria-label="T.backHome"><AppIcon name="back" :size="26" /></RouterLink>
      <!-- B126: the header is always one word, since W-04 "Training" (B159) -->
      <h1>{{ T.proposal }}</h1>
      <button type="button" class="hstart" data-testid="start" @click="startTraining">
        <AppIcon name="play" :size="18" />{{ T.start }}
      </button>
    </header>
    <main class="ph-body">
      <StorageNotice />
      <ChildCountPicker small :model-value="t.childCount" @update:model-value="setCount" />

      <!-- K41 (ontwerp v6): the block stepper on its own line, right above the time bar -->
      <div class="blocks-row" data-testid="blocks">
        <div class="blocks-text">
          <span class="h2 blocks-title">{{ T.blocksTitle }}</span>
          <span class="hint" data-testid="blocks-meaning">{{
            T.blocksMeaning(blockCount, `${Math.round(total / 60)} min`)
          }}</span>
        </div>
        <span class="stepper" role="group" :aria-label="T.blocksTitle">
          <button
            type="button"
            :aria-label="T.blockFewer"
            :disabled="blockCount <= BLOCK_COUNT_MIN"
            @click="changeBlocks(-1)"
          >
            <AppIcon name="minus" />
          </button>
          <span class="stepper-value" aria-live="polite" data-testid="block-count">{{ blockCount }}</span>
          <button type="button" :aria-label="T.blockMore" :disabled="!canAddBlock(t)" @click="changeBlocks(1)">
            <AppIcon name="plus" />
          </button>
        </span>
      </div>

      <!-- W-03 (B145): no confirmation line without deviations; warnings stay (AC-19). -->
      <section v-if="warningList.length > 0" class="warn warn-m status-line" aria-live="polite">
        <AppIcon name="warn" :size="18" />
        <div>
          <b class="warn-title-s">{{ findingsHeader(warningList.length) }}</b> {{ findingsCanStart }}
          <ul class="warn-list">
            <li v-for="(f, i) in warningList" :key="i">{{ findingSummary(f) }}</li>
          </ul>
        </div>
      </section>
      <button v-if="!isStandard(t)" type="button" class="btn full" @click="restoreStandard">
        {{ T.restoreStandard }}
      </button>
      <TimeBar :training="t" />

      <ol class="segments">
        <li v-for="(k, i) in order" :key="k" class="seg-row" :class="{ km: k === 'match' }" :data-segment="k">
          <template v-if="block(k)">
            <div class="seg-head">
              <i class="nr" aria-hidden="true">{{ i + 1 }}</i><b class="seg-title">{{ segmentLabel(k) }}</b>
              <ExpandButton
                v-if="exerciseById(block(k)!.exerciseId)"
                :name="exerciseById(block(k)!.exerciseId)!.name"
                :expanded="open === k"
                :controls="detailsId(k)"
                @toggle="toggle(k)"
              />
            </div>
            <div class="seg-name">
              {{ exerciseById(block(k)!.exerciseId)?.name ?? T.notInCatalogName }}{{ fieldText(block(k)!.exerciseId) }}
            </div>
            <p v-if="isBlockKey(k) && repeatOf(t, k)" class="info-line">
              {{ T.repeatLine(segmentLabel(repeatOf(t, k)!.sameAs), repeatOf(t, k)!.fitting) }}
            </p>
            <div v-for="(f, j) in segInfo(k)" :key="'i' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
            <div class="seg-controls">
              <DurationStepper
                :seconds="block(k)!.durationSeconds"
                :label="segmentLabel(k)"
                @change="setDuration(k, $event)"
              />
              <RouterLink class="btn" :to="`/training/vervang/${k}`">{{ T.replace }}</RouterLink>
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
            <ExerciseDetails
              v-if="open === k && exerciseById(block(k)!.exerciseId)"
              :id="detailsId(k)"
              :exercise="exerciseById(block(k)!.exerciseId)!"
              players
            />
          </template>

          <!-- The match (FR-08): always the last block (B161), adjustable per minute, not replaceable -->
          <template v-else>
            <div class="seg-head">
              <i class="nr km" aria-hidden="true">P</i><b class="seg-title">{{ segmentLabel(k) }}</b>
              <ExpandButton
                :name="catalog.match.name"
                :expanded="open === k"
                :controls="detailsId(k)"
                @toggle="toggle(k)"
              />
            </div>
            <div class="seg-name">{{ T.matchLine(catalog.match.name, setup.teamA, setup.teamB, setup.field) }}</div>
            <div class="seg-controls">
              <DurationStepper
                :seconds="t.match.durationSeconds"
                :warn="segWarnings(k).some((f) => f.code === 'W3')"
                :label="segmentLabel(k)"
                @change="setDuration(k, $event)"
              />
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
            <ExerciseDetails v-if="open === k" :id="detailsId(k)" :match="catalog.match" :child-count="t.childCount" />
          </template>
        </li>
      </ol>

      <!-- B160: no fixed 60 minutes; the total is the sum, without a requirement -->
      <div class="total-row" data-testid="total">
        <span>{{ T.total }}</span>
        <span class="total-value">{{ mmss(total) }}</span>
      </div>
      <button type="button" class="btn full" @click="confirming = true">{{ T.newProposal }}</button>
      <div ref="endEl" class="scroll-end" aria-hidden="true"></div>
      <div v-if="!atEnd" class="scroll-hint" aria-hidden="true" data-testid="scroll-hint">
        <AppIcon name="down" :size="14" />{{ T.scrollHint }}
      </div>
    </main>

    <ConfirmDialog
      v-if="confirming"
      :title="T.confirmTitle"
      :text="T.confirmText(t.createdAt, t.childCount, t.childCount)"
      :yes="T.confirmYes"
      :no="T.confirmNo"
      @yes="renew"
      @no="keep"
    />
  </div>
</template>
