<script setup lang="ts">
// S3 proposal and adjusting, with S4 warnings (FR-06–FR-14, FR-21–FR-23; K01, K02, K07, K08, K29, K31).
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { BlockKey, ChildCount, SegmentKey } from '../../core/model/types';
import { BLOCK_KEYS, SEGMENT_ORDER } from '../../core/model/types';
import { totalSeconds, TOTAL_SECONDS } from '../../core/model/rules';
import { findingsFor, matchSetup } from '../../core/check/check';
import ChildCountPicker from '../components/ChildCountPicker.vue';
import ConfirmDialog from '../components/ConfirmDialog.vue';
import DurationStepper from '../components/DurationStepper.vue';
import StorageNotice from '../components/StorageNotice.vue';
import TimeBar from '../components/TimeBar.vue';
import { startTraining } from '../run';
import {
  app,
  catalog,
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
  findingsCanStart,
  findingsHeader,
  findingSummary,
  SEGMENT_LABEL,
  T,
} from '../texts.nl';

const router = useRouter();
const confirming = ref(false);
onMounted(() => {
  if (!app.lastTraining) router.replace('/');
});

const t = computed(() => app.lastTraining);
const total = computed(() => (t.value ? totalSeconds(t.value.segments) : 0));
const setup = computed(() => (t.value ? matchSetup(catalog.match, t.value.childCount) : null));
const isBlock = (k: SegmentKey): k is BlockKey => (BLOCK_KEYS as readonly string[]).includes(k);
const segWarnings = (k: SegmentKey) => findingsFor(findings.value, k).filter((f) => f.level === 'warning');
/** In S3 the block shows B52, FR-11 and "niet meer in de catalogus"; match info belongs on the cheat sheet (S10). */
const segInfo = (k: SegmentKey) =>
  findingsFor(findings.value, k).filter(
    (f) => f.level === 'info' && f.segment !== 'match', // incl. FR-11 (AC-28)
  );
const sourceLonger = (k: SegmentKey) => findingsFor(findings.value, k).some((f) => f.code === 'sourceDuration');
const fieldText = (id: string) => {
  const e = exerciseById(id);
  return e?.fieldSizes?.length ? ` · ${e.fieldSizes.map(field).join(' of ')}` : '';
};

function setCount(n: ChildCount) {
  firstTap();
  updateTraining((x) => (x.childCount = n)); // FR-05, FR-12: a lasting change of the training
}
function setDuration(k: SegmentKey, seconds: number) {
  firstTap();
  if (k === 'match') return; // B75, AC-44: never adjustable
  updateTraining((x) => ((x.segments[k] as { durationSeconds: number }).durationSeconds = seconds));
}
function renew() {
  confirming.value = false;
  if (!t.value) return;
  if (!propose(t.value.childCount, t.value)) router.push('/geen-voorstel');
}
</script>

<template>
  <div v-if="t && setup" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="btn" to="/" :aria-label="T.backHome">←</RouterLink>
      <h1>{{ T.proposal }}</h1>
      <button type="button" class="btn prim" data-testid="start" @click="startTraining">{{ T.start }}</button>
    </header>
    <main class="ph-body">
      <StorageNotice />
      <ChildCountPicker small :model-value="t.childCount" @update:model-value="setCount" />

      <div v-if="warningList.length === 0" class="ok status-line">{{ T.okTotal(total) }}</div>
      <section v-else class="warn status-line" aria-live="polite">
        <p>
          <b class="warn-title-s">{{ findingsHeader(warningList.length) }}</b> {{ findingsCanStart }}
        </p>
        <ul class="warn-list">
          <li v-for="(f, i) in warningList" :key="i">{{ findingSummary(f) }}</li>
        </ul>
      </section>
      <button v-if="!isStandard(t)" type="button" class="btn full" @click="restoreStandard">
        {{ T.restoreStandard }}
      </button>
      <p class="muted tiny">{{ T.rememberedDirectly }}</p>
      <TimeBar :training="t" />

      <ol class="segments">
        <li v-for="(k, i) in SEGMENT_ORDER" :key="k" class="seg-row" :data-segment="k">
          <template v-if="isBlock(k)">
            <div class="seg-head">
              <b>{{ i + 1 }} · {{ SEGMENT_LABEL[k] }}</b>
              <span
                v-if="exerciseById(t.segments[k].exerciseId)?.sourceDurationSeconds"
                class="small"
                :class="sourceLonger(k) ? 'bold' : 'muted'"
              >
                {{ T.sourceMinutes(exerciseById(t.segments[k].exerciseId)!.sourceDurationSeconds!) }}
              </span>
            </div>
            <div class="seg-name">
              {{ exerciseById(t.segments[k].exerciseId)?.name ?? T.notInCatalogName
              }}{{ fieldText(t.segments[k].exerciseId) }}
            </div>
            <p v-if="repeatOf(t, k)" class="info-line">
              {{ T.repeatLine(SEGMENT_LABEL[repeatOf(t, k)!.sameAs], repeatOf(t, k)!.fitting) }}
            </p>
            <div v-for="(f, j) in segInfo(k)" :key="'i' + j" class="warn warn-s">{{ findingAtSegment(f) }}</div>
            <div class="seg-controls">
              <DurationStepper
                :seconds="t.segments[k].durationSeconds"
                :warn="segWarnings(k).some((f) => f.code === 'W4')"
                :label="SEGMENT_LABEL[k]"
                @change="setDuration(k, $event)"
              />
              <RouterLink class="btn" :to="`/voorstel/vervang/${k}`">{{ T.replace }}</RouterLink>
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">{{ findingAtSegment(f) }}</div>
          </template>

          <template v-else-if="k === 'match'">
            <div class="seg-head">
              <b>{{ i + 1 }} · {{ SEGMENT_LABEL[k] }}</b>
              <span class="match-fixed"
                >15:00 <span class="muted small">{{ T.matchFixed }}</span></span
              >
            </div>
            <div class="seg-name">{{ T.matchLine(catalog.match.name, setup.teamA, setup.teamB, setup.field) }}</div>
            <p class="muted tiny">{{ T.matchNote }}</p>
            <a class="src link-target" :href="catalog.match.sourceUrl" target="_blank" rel="noopener noreferrer">{{
              T.sourceLink(catalog.match.sourceUrl)
            }}</a>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">{{ findingAtSegment(f) }}</div>
          </template>

          <template v-else>
            <div class="seg-simple">
              <span>{{ i + 1 }} · {{ SEGMENT_LABEL[k] }}</span>
              <DurationStepper
                :seconds="t.segments[k].durationSeconds"
                :warn="segWarnings(k).length > 0"
                :label="SEGMENT_LABEL[k]"
                @change="setDuration(k, $event)"
              />
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">{{ findingAtSegment(f) }}</div>
          </template>
        </li>
      </ol>

      <div class="total-row" :class="{ 'warn-text': total !== TOTAL_SECONDS }">
        <span>{{ T.total }}</span><span>{{ Math.floor(total / 60) }}:{{ String(total % 60).padStart(2, '0') }}</span>
      </div>
      <button type="button" class="btn full" @click="confirming = true">{{ T.newProposal }}</button>
      <p class="muted tiny">{{ T.newProposalHint }}</p>
    </main>

    <ConfirmDialog
      v-if="confirming"
      :title="T.confirmTitle"
      :text="T.confirmText(t.createdAt, t.childCount, t.childCount)"
      :yes="T.confirmYes"
      :no="T.confirmNo"
      @yes="renew"
      @no="confirming = false"
    />
  </div>
</template>
