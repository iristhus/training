<script setup lang="ts">
// S3 proposal and adjusting, with S4 warnings (FR-06–FR-14, FR-21–FR-23; K01, K02, K07, K08, K29, K31).
import { computed, onMounted, onUnmounted, ref } from 'vue';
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
import AppIcon from '../components/AppIcon.vue';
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
const total = computed(() => (t.value ? totalSeconds(t.value.segments) : 0));
const setup = computed(() => (t.value ? matchSetup(catalog.match, t.value.childCount) : null));
const isBlock = (k: SegmentKey): k is BlockKey => (BLOCK_KEYS as readonly string[]).includes(k);
const segWarnings = (k: SegmentKey) => findingsFor(findings.value, k).filter((f) => f.level === 'warning');
/** In S3 the block shows B52, FR-11 and "niet meer in de catalogus"; match info belongs on the cheat sheet (S10). */
const segInfo = (k: SegmentKey) =>
  findingsFor(findings.value, k).filter(
    (f) => f.level === 'info' && f.segment !== 'match', // incl. FR-11 (AC-28)
  );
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
      <RouterLink class="ib" to="/" :aria-label="T.backHome"><AppIcon name="back" :size="26" /></RouterLink>
      <!-- B126: the header is always "Voorstel" -->
      <h1>{{ T.proposal }}</h1>
      <button type="button" class="hstart" data-testid="start" @click="startTraining">
        <AppIcon name="play" :size="18" />{{ T.start }}
      </button>
    </header>
    <main class="ph-body">
      <StorageNotice />
      <ChildCountPicker small :model-value="t.childCount" @update:model-value="setCount" />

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
        <li
          v-for="(k, i) in SEGMENT_ORDER"
          :key="k"
          class="seg-row"
          :class="{ km: k === 'match', ka: k === 'closing' }"
          :data-segment="k"
        >
          <template v-if="isBlock(k)">
            <div class="seg-head">
              <i class="nr" aria-hidden="true">{{ i + 1 }}</i><b class="seg-title">{{ SEGMENT_LABEL[k] }}</b>
            </div>
            <div class="seg-name">
              {{ exerciseById(t.segments[k].exerciseId)?.name ?? T.notInCatalogName
              }}{{ fieldText(t.segments[k].exerciseId) }}
            </div>
            <p v-if="repeatOf(t, k)" class="info-line">
              {{ T.repeatLine(SEGMENT_LABEL[repeatOf(t, k)!.sameAs], repeatOf(t, k)!.fitting) }}
            </p>
            <div v-for="(f, j) in segInfo(k)" :key="'i' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
            <div class="seg-controls">
              <DurationStepper
                :seconds="t.segments[k].durationSeconds"
                :warn="segWarnings(k).some((f) => f.code === 'W4')"
                :label="SEGMENT_LABEL[k]"
                @change="setDuration(k, $event)"
              />
              <RouterLink class="btn" :to="`/voorstel/vervang/${k}`">{{ T.replace }}</RouterLink>
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
          </template>

          <template v-else-if="k === 'match'">
            <div class="seg-head">
              <i class="nr km" aria-hidden="true">P</i><b class="seg-title">{{ SEGMENT_LABEL[k] }}</b>
              <span class="match-fixed"
                >15:00 <small>{{ T.matchFixed }}</small></span
              >
            </div>
            <div class="seg-name">{{ T.matchLine(catalog.match.name, setup.teamA, setup.teamB, setup.field) }}</div>
            <p class="hint">{{ T.matchNote }}</p>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
          </template>

          <template v-else>
            <div class="seg-controls">
              <div class="seg-head">
                <i class="nr ka" aria-hidden="true">A</i><b class="seg-title">{{ SEGMENT_LABEL[k] }}</b>
              </div>
              <DurationStepper
                :seconds="t.segments[k].durationSeconds"
                :warn="segWarnings(k).length > 0"
                :label="SEGMENT_LABEL[k]"
                @change="setDuration(k, $event)"
              />
            </div>
            <div v-for="(f, j) in segWarnings(k)" :key="'w' + j" class="warn warn-s">
              <AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(f) }}</span>
            </div>
          </template>
        </li>
      </ol>

      <div class="total-row" :class="{ 'warn-text': total !== TOTAL_SECONDS }">
        <span>{{ T.total }}</span>
        <span class="total-value"
          ><AppIcon v-if="total !== TOTAL_SECONDS" name="warn" :size="20" />{{ Math.floor(total / 60) }}:{{
            String(total % 60).padStart(2, '0')
          }}</span
        >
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
      @no="confirming = false"
    />
  </div>
</template>
