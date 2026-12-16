<script setup lang="ts">
// S3-T2 replace a block: "Past" and "Met waarschuwing", everything selectable (K04, AC-29, FR-12).
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { BlockKey, BundledExercise } from '../../core/model/types';
import { blockIndex, blockKey, isBlockKey } from '../../core/model/types';
import { exerciseWarnings } from '../../core/check/check';
import ExerciseDetails from '../components/ExerciseDetails.vue';
import ExpandButton from '../components/ExpandButton.vue';
import AppIcon from '../components/AppIcon.vue';
import { app, catalog, firstTap, updateTraining } from '../state';
import { field, findingAtSegment, segmentLabel, T } from '../texts.nl';

const route = useRoute();
const router = useRouter();
const block = computed(() => route.params.block as BlockKey);
const tab = ref<'fits' | 'warn'>('fits');
/** W-07 (FR-25): at most one card open, also across the tabs; screen state only. */
const open = ref<string | null>(null);

onMounted(() => {
  if (!app.lastTraining || !isBlockKey(block.value) || !app.lastTraining.blocks[blockIndex(block.value)])
    router.replace('/');
});

const t = computed(() => app.lastTraining);
const candidates = computed(() => {
  if (!t.value) return [];
  const current = t.value.blocks[blockIndex(block.value)]?.exerciseId;
  return catalog.exercises
    .filter((e) => e.active && e.id !== current)
    .map((e) => ({ e, warnings: exerciseWarnings(e, block.value, t.value!.childCount, app.settings.room) }));
});
const fits = computed(() => candidates.value.filter((c) => c.warnings.length === 0));
const warned = computed(() => candidates.value.filter((c) => c.warnings.length > 0));
const shown = computed(() => (tab.value === 'fits' ? fits.value : warned.value));

const otherBlock = (e: BundledExercise) => {
  const i = t.value?.blocks.findIndex((b, j) => j !== blockIndex(block.value) && b.exerciseId === e.id) ?? -1;
  return i >= 0 ? blockKey(i) : undefined;
};
const sizeText = (e: BundledExercise) => (e.fieldSizes?.length ? ` · ${e.fieldSizes.map(field).join(' of ')}` : '');

function choose(e: BundledExercise) {
  firstTap();
  updateTraining((x) => {
    const b = x.blocks[blockIndex(block.value)];
    if (b) b.exerciseId = e.id;
  });
  router.push('/training');
}
</script>

<template>
  <div v-if="t" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="ib" to="/training" :aria-label="T.backToTraining"
        ><AppIcon name="back" :size="26"
      /></RouterLink>
      <h1>{{ T.replaceTitle(segmentLabel(block)) }}</h1>
    </header>
    <main class="ph-body">
      <div class="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="btn"
          :class="{ prim: tab === 'fits' }"
          :aria-selected="tab === 'fits'"
          @click="tab = 'fits'"
        >
          {{ T.tabFits(fits.length) }}
        </button>
        <button
          type="button"
          role="tab"
          class="btn"
          :class="{ prim: tab === 'warn' }"
          :aria-selected="tab === 'warn'"
          @click="tab = 'warn'"
        >
          {{ T.tabWarn(warned.length) }}
        </button>
      </div>
      <p v-if="shown.length === 0" class="hint">{{ T.noneInTab }}</p>
      <div v-for="c in shown" :key="c.e.id" class="cand" :data-exercise="c.e.id">
        <div class="cand-main">
          <!-- B184: the name is no button any more -->
          <span class="cand-name">{{ c.e.name }}</span>
          <span class="hint cand-meta"
            >{{ T.childrenRange(c.e.playersMin, c.e.playersMax) }}{{ sizeText(c.e)
            }}<template v-if="otherBlock(c.e)"> · {{ T.alreadyIn(segmentLabel(otherBlock(c.e)!)) }}</template></span
          >
          <span v-if="c.warnings.length === 0 && c.e.fieldSizes !== null" class="ok badge"
            ><AppIcon name="check" :size="14" />{{ T.fitsBadge }}</span
          >
          <span v-if="c.warnings.length === 0 && c.e.fieldSizes === null" class="warn warn-s"
            ><AppIcon name="warn" :size="16" /><span>{{
              findingAtSegment({ level: 'info', code: 'noFieldSize', segment: block })
            }}</span></span
          >
          <span v-for="(w, i) in c.warnings" :key="i" class="warn warn-s"
            ><AppIcon name="warn" :size="16" /><span>{{ findingAtSegment(w) }}</span></span
          >
        </div>
        <!-- B185: the round button right of the name, "Kies" below it -->
        <ExpandButton
          :name="c.e.name"
          :expanded="open === c.e.id"
          :controls="`details-${c.e.id}`"
          @toggle="open = open === c.e.id ? null : c.e.id"
        />
        <button type="button" class="btn" @click="choose(c.e)">{{ T.choose }}</button>
        <ExerciseDetails v-if="open === c.e.id" :id="`details-${c.e.id}`" :exercise="c.e" />
      </div>
    </main>
  </div>
</template>
