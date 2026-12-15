<script setup lang="ts">
// S3-T2 replace a block: "Past" and "Met waarschuwing", everything selectable (K04, AC-29, FR-12).
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { BlockKey, BundledExercise } from '../../core/model/types';
import { BLOCK_KEYS } from '../../core/model/types';
import { exerciseWarnings } from '../../core/check/check';
import SketchSvg from '../components/SketchSvg.vue';
import { app, catalog, firstTap, updateTraining } from '../state';
import { equipmentLine, field, findingAtSegment, SEGMENT_LABEL, T } from '../texts.nl';

const route = useRoute();
const router = useRouter();
const block = computed(() => route.params.block as BlockKey);
const tab = ref<'fits' | 'warn'>('fits');
const open = ref<string | null>(null);

onMounted(() => {
  if (!app.lastTraining || !(BLOCK_KEYS as readonly string[]).includes(block.value)) router.replace('/');
});

const t = computed(() => app.lastTraining);
const candidates = computed(() => {
  if (!t.value) return [];
  const current = t.value.segments[block.value]?.exerciseId;
  return catalog.exercises
    .filter((e) => e.active && e.id !== current)
    .map((e) => ({ e, warnings: exerciseWarnings(e, block.value, t.value!.childCount, app.settings.room) }));
});
const fits = computed(() => candidates.value.filter((c) => c.warnings.length === 0));
const warned = computed(() => candidates.value.filter((c) => c.warnings.length > 0));
const shown = computed(() => (tab.value === 'fits' ? fits.value : warned.value));

const otherBlock = (e: BundledExercise) =>
  BLOCK_KEYS.find((k) => k !== block.value && t.value?.segments[k].exerciseId === e.id);
const sizeText = (e: BundledExercise) => (e.fieldSizes?.length ? ` · ${e.fieldSizes.map(field).join(' of ')}` : '');

function choose(e: BundledExercise) {
  firstTap();
  updateTraining((x) => (x.segments[block.value].exerciseId = e.id));
  router.push('/voorstel');
}
</script>

<template>
  <div v-if="t" class="screen-frame">
    <header class="ph-head">
      <RouterLink class="btn" to="/voorstel" :aria-label="T.proposal">←</RouterLink>
      <h1>{{ T.replaceTitle(SEGMENT_LABEL[block]) }}</h1>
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
          class="btn tab-small"
          :class="{ prim: tab === 'warn' }"
          :aria-selected="tab === 'warn'"
          @click="tab = 'warn'"
        >
          {{ T.tabWarn(warned.length) }}
        </button>
      </div>
      <p v-if="shown.length === 0" class="muted">{{ T.noneInTab }}</p>
      <div v-for="c in shown" :key="c.e.id" class="card cand" :data-exercise="c.e.id">
        <div class="cand-main">
          <button
            type="button"
            class="cand-name"
            :aria-expanded="open === c.e.id"
            @click="open = open === c.e.id ? null : c.e.id"
          >
            {{ c.e.name }}
          </button>
          <span class="muted small cand-meta"
            >{{ T.childrenRange(c.e.playersMin, c.e.playersMax) }}{{ sizeText(c.e)
            }}<template v-if="otherBlock(c.e)"> · {{ T.alreadyIn(SEGMENT_LABEL[otherBlock(c.e)!]) }}</template></span
          >
          <span v-if="c.warnings.length === 0 && c.e.fieldSizes !== null" class="ok badge">{{ T.fitsBadge }}</span>
          <span v-if="c.warnings.length === 0 && c.e.fieldSizes === null" class="warn badge">{{
            findingAtSegment({ level: 'info', code: 'noFieldSize', segment: block })
          }}</span>
          <span v-for="(w, i) in c.warnings" :key="i" class="warn badge">{{ findingAtSegment(w) }}</span>
        </div>
        <button type="button" class="btn" @click="choose(c.e)">{{ T.choose }}</button>
        <div v-if="open === c.e.id" class="cand-detail">
          <SketchSvg :svg="c.e.sketchSvg" />
          <ol class="explanation">
            <li v-for="(line, i) in c.e.explanation" :key="i">{{ line }}</li>
          </ol>
          <p class="small">
            <b>{{ T.equipmentLabel }}:</b> {{ equipmentLine(c.e.equipment) }}
          </p>
          <a class="src link-target" :href="c.e.sourceUrl" target="_blank" rel="noopener noreferrer">{{
            T.sourceKnvb
          }}</a>
        </div>
      </div>
      <p class="muted small">{{ T.replaceHint }}</p>
    </main>
  </div>
</template>
